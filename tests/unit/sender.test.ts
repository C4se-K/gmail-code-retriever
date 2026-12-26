// @vitest-environment happy-dom
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { DEMO_ORIGIN } from "../../src/config";
import { readSenderEmail } from "../../src/sender";
import { DEMO_BODY, stubTab } from "../helpers/page";

function openPage(url: string): void {
  (
    window as unknown as { happyDOM: { setURL(url: string): void } }
  ).happyDOM.setURL(url);
}

function enter(address: string): void {
  document.querySelector<HTMLInputElement>("#sender-email")!.value = address;
}

beforeEach(() => {
  openPage(`${DEMO_ORIGIN}/`);
  document.body.innerHTML = DEMO_BODY;
  stubTab();
});

afterEach(() => vi.unstubAllGlobals());

test("the address on the demo page is read and trimmed", async () => {
  enter(" no-reply@example.com ");
  expect(await readSenderEmail()).toBe("no-reply@example.com");
});

test.each([
  ["an empty box", ""],
  ["an invalid address", "no-reply"],
])("%s gives nothing", async (_title, address) => {
  enter(address);
  expect(await readSenderEmail()).toBeUndefined();
});

test("a page without the box gives nothing", async () => {
  document.querySelector("#sender-email")!.remove();
  expect(await readSenderEmail()).toBeUndefined();
});

test.each(["https://example.com/", "http://localhost:3000/"])(
  "the same box on %s is ignored",
  async (url) => {
    openPage(url);
    enter("no-reply@example.com");
    expect(await readSenderEmail()).toBeUndefined();
  },
);

test("a page that can't be read gives nothing", async () => {
  vi.mocked(chrome.scripting.executeScript).mockRejectedValue(
    new Error("Cannot access a chrome:// URL"),
  );
  expect(await readSenderEmail()).toBeUndefined();
});
