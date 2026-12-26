import { afterEach, beforeEach, expect, test, vi } from "vitest";

const REDIRECT_URL = "https://extension.example.com/";
const HOUR_MS = 60 * 60 * 1000;

type Flow = { url: string; interactive: boolean };

let stored: Record<string, unknown>;
let auth: typeof import("../../src/auth");
const launchWebAuthFlow = vi.fn<(flow: Flow) => Promise<string>>();

/** The address Google sends the browser back to after a sign-in. */
function redirect({ url }: Flow, result: Record<string, string>): string {
  const state = new URL(url).searchParams.get("state") ?? "";
  return `${REDIRECT_URL}#${new URLSearchParams({ state, ...result })}`;
}

function succeed(flow: Flow): string {
  return redirect(flow, { access_token: "new-token", expires_in: "3599" });
}

/** For each sign-in attempt, whether it was allowed to open a window. */
function attempts(): boolean[] {
  return launchWebAuthFlow.mock.calls.map(([flow]) => flow.interactive);
}

function storeToken(expiresAt: number): void {
  stored.googleToken = { value: "old-token", expiresAt };
}

beforeEach(async () => {
  stored = {};
  launchWebAuthFlow.mockReset().mockImplementation(async (flow) => succeed(flow));
  vi.stubGlobal("chrome", {
    identity: { getRedirectURL: () => REDIRECT_URL, launchWebAuthFlow },
    storage: {
      session: {
        get: vi.fn(async (key: string) => ({ [key]: stored[key] })),
        set: vi.fn(async (items: object) => void Object.assign(stored, items)),
        remove: vi.fn(async (key: string) => void delete stored[key]),
      },
    },
  });
  // Loaded again for every test, since it remembers a pending sign-in.
  vi.resetModules();
  auth = await import("../../src/auth");
});

afterEach(() => {
  vi.doUnmock("../../src/config");
  vi.unstubAllGlobals();
});

test("a valid stored token is reused", async () => {
  storeToken(Date.now() + HOUR_MS);
  expect(await auth.getToken()).toBe("old-token");
  expect(attempts()).toEqual([]);
});

test("an expired token is renewed silently first", async () => {
  storeToken(Date.now() - 1);
  expect(await auth.getToken()).toBe("new-token");
  expect(attempts()).toEqual([false]);
  expect(stored.googleToken).toMatchObject({ value: "new-token" });
});

test("the sign-in window opens if silent renewal fails", async () => {
  storeToken(Date.now() - 1);
  launchWebAuthFlow.mockImplementation(async (flow) =>
    flow.interactive
      ? succeed(flow)
      : redirect(flow, { error: "interaction_required" }),
  );
  expect(await auth.getToken()).toBe("new-token");
  expect(attempts()).toEqual([false, true]);
});

test("a wrong state value is rejected", async () => {
  launchWebAuthFlow.mockImplementation(async (flow) =>
    redirect(flow, { access_token: "x", expires_in: "3599", state: "wrong" }),
  );
  await expect(auth.getToken()).rejects.toThrow(
    "Google sign-in failed: state mismatch",
  );
  expect(stored).toEqual({});
});

test("a google error is reported clearly", async () => {
  launchWebAuthFlow.mockImplementation(async (flow) =>
    redirect(flow, { error: "access_denied" }),
  );
  await expect(auth.getToken()).rejects.toThrow(
    "Google sign-in failed: access_denied",
  );
  expect(stored).toEqual({});
});

test("forgetToken drops the stored token", async () => {
  storeToken(Date.now() + HOUR_MS);
  await auth.forgetToken();
  expect(stored).toEqual({});
});

// There is no check for this yet (D-036). Change `test.fails` to `test` when
// there is.
test.fails("bug: a blank client id gives a clear error", async () => {
  vi.doMock("../../src/config", async (importOriginal) => ({
    ...(await importOriginal<typeof import("../../src/config")>()),
    GOOGLE_CLIENT_ID: "",
  }));
  vi.resetModules();
  auth = await import("../../src/auth");
  // What Chrome reports when Google shows an error page instead of a sign-in.
  launchWebAuthFlow.mockRejectedValue(
    new Error("Authorization page could not be loaded."),
  );

  await expect(auth.getToken()).rejects.toThrow(/client id/i);
});
