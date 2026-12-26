import { afterEach, expect, test, vi } from "vitest";
import { readPageUrl } from "../../src/tab";

function stubOpenTabs(tabs: { url?: string }[]): void {
  vi.stubGlobal("chrome", { tabs: { query: vi.fn(async () => tabs) } });
}

afterEach(() => vi.unstubAllGlobals());

test.each(["https://login.github.com/session", "http://localhost:5174/"])(
  "%s is read",
  async (url) => {
    stubOpenTabs([{ url }]);
    expect(await readPageUrl()).toBe(url);
    expect(chrome.tabs.query).toHaveBeenCalledWith({
      active: true,
      currentWindow: true,
    });
  },
);

test.each([
  ["a browser page", [{ url: "chrome://extensions/" }]],
  ["a local file", [{ url: "file:///C:/page.html" }]],
  ["a tab without access", [{}]],
  ["no tab", []],
])("%s is not read", async (_title, tabs) => {
  stubOpenTabs(tabs);
  expect(await readPageUrl()).toBeUndefined();
});
