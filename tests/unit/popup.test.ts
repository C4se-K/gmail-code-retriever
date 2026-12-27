// @vitest-environment happy-dom
import { afterEach, expect, test, vi } from "vitest";
import type { Progress } from "../../src/state";

const WORKING: Progress = {
  domain: "github.com",
  status: "No code yet. Still checking…",
  codes: [],
};
const FOUND: Progress = {
  domain: "github.com",
  status: "Trying codes…",
  codes: ["111111", "222222"],
  code: "111111",
  report: {
    input: "single",
    boxes: 1,
    hints: true,
    filled: true,
    clicked: true,
    button: "Verify",
  },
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

function getSpinner(): Element | null {
  return document.querySelector(".spinner");
}

function getWarning(): string | undefined {
  return document.querySelector('[role="alert"]')?.textContent ?? undefined;
}

function getCopyButton(): HTMLButtonElement | null {
  return document.querySelector("button");
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

test.each([
  ["before the run has started", undefined],
  ["while there is no code yet", WORKING],
  ["while only used codes are found", { ...WORKING, codes: ["111111"] }],
])("it reports being opened and shows only a spinner %s", async (_title, progress) => {
  await open(undefined, progress);
  expect(sendMessage).toHaveBeenCalledWith({ type: "opened" });
  await vi.waitFor(() => expect(getSpinner()).not.toBeNull());
  expect(getSwitch().checked).toBe(true);
  expect(text()).toBe("On");
});

test("the code replaces the spinner, without any readouts", async () => {
  await open(true, WORKING);
  await vi.waitFor(() => expect(getSpinner()).not.toBeNull());
  change({ progress: { newValue: FOUND } });
  await vi.waitFor(() => expect(text()).toBe("On111111"));
  expect(getSpinner()).toBeNull();
});

test("the code stays if the site hasn't accepted it in time", async () => {
  await open(true, { ...FOUND, timedOut: true });
  await vi.waitFor(() => expect(text()).toBe("On111111"));
});

test("it says so when no code was found in time", async () => {
  await open(true, { ...WORKING, timedOut: true });
  await vi.waitFor(() => expect(getWarning()).toBe("Failed to find code"));
  expect(getSpinner()).toBeNull();
  expect(getCopyButton()).toBeNull();
});

test("an error is shown with its reason", async () => {
  await open(true, { codes: [], error: "This page can't be read." });
  await vi.waitFor(() => expect(getWarning()).toBe("This page can't be read."));
  expect(getSpinner()).toBeNull();
});

test("an error after the code was found leaves the code there", async () => {
  await open(true, { ...FOUND, error: "Could not archive the email" });
  await vi.waitFor(() => expect(getWarning()).toBe("Could not archive the email"));
  expect(text()).toContain("111111");
});

test("the button copies the code, and starts over for a new code", async () => {
  await open(true, FOUND);
  await vi.waitFor(() => expect(getCopyButton()).not.toBeNull());
  const writeText = vi
    .spyOn(navigator.clipboard, "writeText")
    .mockResolvedValue(undefined);
  getCopyButton()!.click();
  await vi.waitFor(() => expect(getCopyButton()!.getAttribute("aria-label")).toBe("Copied"));
  expect(writeText).toHaveBeenCalledWith("111111");

  change({ progress: { newValue: { ...FOUND, code: "333333" } } });
  await vi.waitFor(() => expect(text()).toBe("On333333"));
  expect(getCopyButton()!.getAttribute("aria-label")).toBe("Copy code");
});

test("it says so when copying fails", async () => {
  await open(true, FOUND);
  await vi.waitFor(() => expect(getCopyButton()).not.toBeNull());
  vi.spyOn(navigator.clipboard, "writeText").mockRejectedValue(new Error());
  getCopyButton()!.click();
  await vi.waitFor(() =>
    expect(getCopyButton()!.getAttribute("aria-label")).toBe("Copy failed"),
  );
});

test("while off it shows only the switch", async () => {
  await open(false, FOUND);
  await vi.waitFor(() => expect(getSwitch()).not.toBeNull());
  expect(getSwitch().checked).toBe(false);
  expect(text()).toBe("Off");
});

test("clicking the switch asks the background to change it", async () => {
  await open(true, FOUND);
  await vi.waitFor(() => expect(getSwitch()).not.toBeNull());
  getSwitch().click();
  expect(sendMessage).toHaveBeenLastCalledWith({
    type: "setEnabled",
    enabled: false,
  });
  // The slider moves right away, before the background has answered.
  await vi.waitFor(() => expect(getSwitch().checked).toBe(false));
  change({ enabled: { newValue: false }, progress: {} });
  await vi.waitFor(() => expect(text()).toBe("Off"));
});
