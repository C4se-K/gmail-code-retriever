// @vitest-environment happy-dom
import { afterEach, expect, test, vi } from "vitest";
import type { Progress } from "../../src/state";

const PROGRESS: Progress = {
  domain: "github.com",
  status: "Trying codes…",
  codes: ["111111"],
};

type Changes = Record<string, { newValue?: unknown }>;

const sendMessage = vi.fn();
let change: (changes: Changes) => void;

function text(): string {
  return document.body.textContent ?? "";
}

async function open(enabled: boolean | undefined, progress?: Progress) {
  document.body.innerHTML = '<div id="root"></div>';
  sendMessage.mockReset();
  vi.stubGlobal("chrome", {
    storage: {
      local: { get: async () => ({ enabled }) },
      session: { get: async () => ({ progress }) },
      onChanged: {
        addListener: (listener: typeof change) => (change = listener),
        removeListener: () => {},
      },
    },
    runtime: { sendMessage },
  });
  vi.resetModules();
  await import("../../src/popup");
  await vi.waitFor(() => expect(sendMessage).toHaveBeenCalledOnce());
}

function getSwitch(): HTMLInputElement {
  return document.querySelector<HTMLInputElement>('[role="switch"]')!;
}

afterEach(() => vi.unstubAllGlobals());

test("it reports being opened and shows the run's progress", async () => {
  await open(undefined, PROGRESS);
  expect(sendMessage).toHaveBeenCalledWith({ type: "opened" });
  await vi.waitFor(() => expect(text()).toContain("Domain: github.com"));
  expect(getSwitch().checked).toBe(true);
  expect(text()).toContain("111111");
});

test("it follows the progress while it is open", async () => {
  await open(true, PROGRESS);
  change({ progress: { newValue: { ...PROGRESS, status: "Accepted: 111111" } } });
  await vi.waitFor(() => expect(text()).toContain("Accepted: 111111"));
});

test("while off it shows only the switch", async () => {
  await open(false, PROGRESS);
  await vi.waitFor(() => expect(getSwitch()).not.toBeNull());
  expect(getSwitch().checked).toBe(false);
  expect(text()).toBe("Off");
});

test("clicking the switch asks the background to change it", async () => {
  await open(true, PROGRESS);
  await vi.waitFor(() => expect(getSwitch()).not.toBeNull());
  getSwitch().click();
  expect(sendMessage).toHaveBeenLastCalledWith({
    type: "setEnabled",
    enabled: false,
  });
  change({ enabled: { newValue: false }, progress: {} });
  await vi.waitFor(() => expect(text()).toBe("Off"));
});
