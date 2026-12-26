export interface OpenPage {
  tabId: number;
  url: string;
}

/**
 * The page the extension was clicked on. Undefined if it isn't a website, such
 * as the browser's own settings.
 */
export async function getOpenPage(): Promise<OpenPage | undefined> {
  // The background script has no window of its own to call the current one.
  const [tab] = await chrome.tabs.query({
    active: true,
    lastFocusedWindow: true,
  });
  if (tab?.id === undefined || !tab.url || !/^https?:/i.test(tab.url)) {
    return undefined;
  }
  return { tabId: tab.id, url: tab.url };
}

/**
 * Runs a function inside the page in this tab. The function can't use anything
 * defined outside its own body.
 */
export async function runInTab<Args extends unknown[], Result>(
  tabId: number,
  func: (...args: Args) => Result,
  args: Args,
): Promise<Awaited<Result> | undefined> {
  const [injection] = await chrome.scripting.executeScript({
    target: { tabId },
    func,
    args,
  });
  return injection?.result as Awaited<Result> | undefined;
}
