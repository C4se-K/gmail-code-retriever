import { afterEach, beforeEach, expect, test, vi } from "vitest";
import type { AuthRequest, AuthResponse } from "../../src/background";

const REDIRECT_URL = "https://extension.example.com/";
const HOUR_MS = 60 * 60 * 1000;

type Listener = (
  request: AuthRequest,
  sender: unknown,
  sendResponse: (response: AuthResponse) => void,
) => boolean;
type Flow = { url: string; interactive: boolean };

let stored: Record<string, unknown>;
let listener: Listener;
const launchWebAuthFlow = vi.fn<(flow: Flow) => Promise<string>>();

function ask(type: AuthRequest["type"]): Promise<AuthResponse> {
  return new Promise((resolve) => listener({ type }, {}, resolve));
}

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
    runtime: {
      onMessage: { addListener: (added: Listener) => (listener = added) },
    },
  });
  // Loaded again for every test, since it registers its listener on load.
  vi.resetModules();
  await import("../../src/background");
});

afterEach(() => {
  vi.doUnmock("../../src/config");
  vi.unstubAllGlobals();
});

test("a valid stored token is reused", async () => {
  storeToken(Date.now() + HOUR_MS);
  expect(await ask("getToken")).toEqual({ token: "old-token" });
  expect(attempts()).toEqual([]);
});

test("an expired token is renewed silently first", async () => {
  storeToken(Date.now() - 1);
  expect(await ask("getToken")).toEqual({ token: "new-token" });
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
  expect(await ask("getToken")).toEqual({ token: "new-token" });
  expect(attempts()).toEqual([false, true]);
});

test("a wrong state value is rejected", async () => {
  launchWebAuthFlow.mockImplementation(async (flow) =>
    redirect(flow, { access_token: "x", expires_in: "3599", state: "wrong" }),
  );
  expect(await ask("getToken")).toEqual({
    error: "Google sign-in failed: state mismatch",
  });
  expect(stored).toEqual({});
});

test("a google error is reported clearly", async () => {
  launchWebAuthFlow.mockImplementation(async (flow) =>
    redirect(flow, { error: "access_denied" }),
  );
  expect(await ask("getToken")).toEqual({
    error: "Google sign-in failed: access_denied",
  });
  expect(stored).toEqual({});
});

test("forgetToken drops the stored token", async () => {
  storeToken(Date.now() + HOUR_MS);
  await ask("forgetToken");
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
  await import("../../src/background");
  // What Chrome reports when Google shows an error page instead of a sign-in.
  launchWebAuthFlow.mockRejectedValue(
    new Error("Authorization page could not be loaded."),
  );

  const { error } = await ask("getToken");
  expect(error).toMatch(/client id/i);
});
