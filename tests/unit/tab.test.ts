import { afterEach, expect, test, vi } from "vitest";
import { getOpenPage } from "../../src/tab";

function stubOpenTabs(tabs: { id?: number; url?: string }[]): void {
  vi.stubGlobal("chrome", { tabs: { query: vi.fn(async () => tabs) } });
}

afterEach(() => vi.unstubAllGlobals());

test.each(["https://login.github.com/session", "http://localhost:5174/"])(
  "%s is read",
  async (url) => {
    stubOpenTabs([{ id: 7, url }]);
    expect(await getOpenPage()).toEqual({ tabId: 7, url });
    expect(chrome.tabs.query).toHaveBeenCalledWith({
      active: true,
      lastFocusedWindow: true,
    });
  },
);

test.each([
  ["a browser page", [{ id: 7, url: "chrome://extensions/" }]],
  ["a local file", [{ id: 7, url: "file:///C:/page.html" }]],
  ["a tab without access", [{ id: 7 }]],
  ["no tab", []],
])("%s is not read", async (_title, tabs) => {
  stubOpenTabs(tabs);
  expect(await getOpenPage()).toBeUndefined();
});
