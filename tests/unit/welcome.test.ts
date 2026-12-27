// @vitest-environment happy-dom
import { afterEach, beforeEach, expect, test, vi } from "vitest";

const sendMessage = vi.fn();

function getButton(): HTMLButtonElement | null {
  return document.querySelector("button");
}

beforeEach(async () => {
  document.body.innerHTML = '<main id="root"></main>';
  sendMessage.mockReset();
  vi.stubGlobal("chrome", { runtime: { sendMessage } });
  vi.resetModules();
  await import("../../src/welcome");
  await vi.waitFor(() => expect(getButton()).not.toBeNull());
});

afterEach(() => vi.unstubAllGlobals());

test("nothing is asked of Google until the button is clicked", () => {
  expect(getButton()!.textContent).toBe("Connect Gmail");
  expect(sendMessage).not.toHaveBeenCalled();
});

test("it waits for the sign-in, then says that it worked", async () => {
  let answer: (result: object) => void = () => {};
  sendMessage.mockReturnValue(new Promise((resolve) => (answer = resolve)));
  getButton()!.click();
  await vi.waitFor(() => expect(getButton()!.disabled).toBe(true));
  expect(sendMessage).toHaveBeenCalledExactlyOnceWith({ type: "connect" });

  answer({});
  await vi.waitFor(() =>
    expect(document.querySelector(".connected")).not.toBeNull(),
  );
  expect(getButton()).toBeNull();
});

test("a failed sign-in shows the reason and can be tried again", async () => {
  sendMessage.mockResolvedValue({ error: "access_denied" });
  getButton()!.click();
  await vi.waitFor(() =>
    expect(document.querySelector('[role="alert"]')?.textContent).toBe(
      "access_denied",
    ),
  );
  expect(getButton()!.textContent).toBe("Try again");
  expect(getButton()!.disabled).toBe(false);
});
