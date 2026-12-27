import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { getToken } from "../../src/auth";
import { runPipeline } from "../../src/pipeline";
import type { ConnectMessage, Message } from "../../src/state";
import { getOpenPage } from "../../src/tab";

vi.mock("../../src/auth", () => ({ getToken: vi.fn() }));
vi.mock("../../src/pipeline", () => ({ runPipeline: vi.fn() }));
vi.mock("../../src/tab", () => ({ getOpenPage: vi.fn() }));

const PAGE = { tabId: 1, url: "https://login.github.com/" };
const OTHER_TAB = { tabId: 2, url: "https://github.com/" };

let local: Record<string, unknown>;
let session: Record<string, unknown>;
/** Resolves with the background's answer. */
let send: (message: Message | ConnectMessage) => Promise<unknown>;
let install: (details: { reason: string }) => void;
const createTab = vi.fn();
/** Ends the runs, in the order they were started. */
let finish: (() => void)[];

function stubArea(items: Record<string, unknown>) {
  return {
    get: async (key: string) => ({ [key]: items[key] }),
    set: async (added: object) => void Object.assign(items, added),
    remove: async (key: string) => void delete items[key],
  };
}

/** Lets everything that isn't waiting for a run finish. */
function settle(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve));
}

async function deliver(...messages: Message[]): Promise<void> {
  messages.forEach((message) => void send(message));
  await settle();
}

const opened: Message = { type: "opened" };
const turnOn: Message = { type: "setEnabled", enabled: true };
const turnOff: Message = { type: "setEnabled", enabled: false };

function signalOf(run: number): AbortSignal {
  return vi.mocked(runPipeline).mock.calls[run][1];
}

beforeEach(async () => {
  local = {};
  session = {};
  finish = [];
  vi.mocked(getOpenPage).mockReset().mockResolvedValue(PAGE);
  vi.mocked(runPipeline)
    .mockReset()
    .mockImplementation(() => new Promise((resolve) => finish.push(resolve)));
  vi.mocked(getToken).mockReset().mockResolvedValue("token");
  createTab.mockReset();
  vi.stubGlobal("chrome", {
    storage: { local: stubArea(local), session: stubArea(session) },
    tabs: { create: createTab },
    runtime: {
      getURL: (path: string) => `chrome-extension://id/${path}`,
      onInstalled: {
        addListener: (listener: typeof install) => (install = listener),
      },
      onMessage: {
        addListener: (
          listener: (
            message: Message | ConnectMessage,
            sender: object,
            respond: (answer?: unknown) => void,
          ) => void,
        ) =>
          (send = (message) =>
            new Promise((resolve) => void listener(message, {}, resolve))),
      },
    },
  });
  // Loaded again for every test, since it remembers the current run.
  vi.resetModules();
  await import("../../src/background");
});

afterEach(() => vi.unstubAllGlobals());

test("opening the popup starts a run on the open page", async () => {
  await deliver(opened);
  expect(runPipeline).toHaveBeenCalledOnce();
  expect(vi.mocked(runPipeline).mock.calls[0][0]).toEqual(PAGE);
});

test("nothing starts while the switch is off", async () => {
  local.enabled = false;
  await deliver(opened);
  expect(getOpenPage).not.toHaveBeenCalled();
  expect(runPipeline).not.toHaveBeenCalled();
});

test("turning the switch on from off starts exactly one run", async () => {
  local.enabled = false;
  await deliver(turnOn, turnOn);
  expect(local.enabled).toBe(true);
  expect(runPipeline).toHaveBeenCalledOnce();
});

test("turning the switch off stops the run and clears its progress", async () => {
  await deliver(opened);
  session.progress = { codes: [] };
  await deliver(turnOff);
  expect(local.enabled).toBe(false);
  expect(signalOf(0).aborted).toBe(true);
  expect(session).toEqual({});
});

test("off right after opening leaves nothing running", async () => {
  await deliver(opened, turnOff);
  expect(vi.mocked(runPipeline).mock.calls.every(([, signal]) => signal.aborted)).toBe(true);
});

test("opening again during a run doesn't start a second one", async () => {
  await deliver(opened, opened);
  await deliver(opened);
  expect(runPipeline).toHaveBeenCalledOnce();
  expect(signalOf(0).aborted).toBe(false);
});

test("opening again after a run has ended starts a new one", async () => {
  await deliver(opened);
  finish[0]();
  await settle();
  await deliver(opened);
  expect(runPipeline).toHaveBeenCalledTimes(2);
});

test.each([
  ["another tab", OTHER_TAB],
  ["another site in the same tab", { ...PAGE, url: "https://example.com/" }],
])("opening on %s replaces the run", async (_title, page) => {
  await deliver(opened);
  vi.mocked(getOpenPage).mockResolvedValue(page);
  await deliver(opened);
  expect(signalOf(0).aborted).toBe(true);
  expect(signalOf(1).aborted).toBe(false);

  // The end of the old run must not be taken for the end of the new one.
  finish[0]();
  await settle();
  await deliver(opened);
  expect(runPipeline).toHaveBeenCalledTimes(2);
});

test("the welcome page opens after installing, but not after an update", () => {
  install({ reason: "update" });
  expect(createTab).not.toHaveBeenCalled();
  install({ reason: "install" });
  expect(createTab).toHaveBeenCalledExactlyOnceWith({
    url: "chrome-extension://id/welcome.html",
  });
});

test("connecting signs in without starting a run", async () => {
  expect(await send({ type: "connect" })).toEqual({});
  expect(getToken).toHaveBeenCalledOnce();
  await settle();
  expect(runPipeline).not.toHaveBeenCalled();
});

test("a failed sign-in is answered with the reason", async () => {
  vi.mocked(getToken).mockRejectedValue(new Error("access_denied"));
  expect(await send({ type: "connect" })).toEqual({ error: "access_denied" });
});

test("the switch still works while the sign-in window is open", async () => {
  vi.mocked(getToken).mockReturnValue(new Promise(() => {}));
  void send({ type: "connect" });
  await deliver(turnOff);
  expect(local.enabled).toBe(false);
});

test("progress is saved for the popup", async () => {
  await deliver(opened);
  const progress = { domain: "github.com", codes: ["111111"] };
  vi.mocked(runPipeline).mock.calls[0][2](progress);
  await settle();
  expect(session.progress).toEqual(progress);
});

test("a page that isn't a website is reported", async () => {
  vi.mocked(getOpenPage).mockResolvedValue(undefined);
  await deliver(opened);
  expect(runPipeline).not.toHaveBeenCalled();
  expect(session.progress).toEqual({
    error: "This page can't be read.",
    codes: [],
  });
});
