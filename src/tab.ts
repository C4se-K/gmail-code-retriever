async function getOpenTab(): Promise<chrome.tabs.Tab | undefined> {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  return tab;
}

/**
 * The URL of the page the popup was opened on. Undefined if it isn't a
 * website, such as the browser's own settings.
 */
export async function readPageUrl(): Promise<string | undefined> {
  const url = (await getOpenTab())?.url;
  return url && /^https?:/i.test(url) ? url : undefined;
}

/**
 * Runs a function inside the page the popup was opened on. The function can't
 * use anything defined outside its own body.
 */
export async function runInTab<Args extends unknown[], Result>(
  func: (...args: Args) => Result,
  args: Args,
): Promise<Awaited<Result> | undefined> {
  const tab = await getOpenTab();
  if (tab?.id === undefined) throw new Error("No open page");

  const [injection] = await chrome.scripting.executeScript({
    target: { tabId: tab.id },
    func,
    args,
  });
  return injection?.result as Awaited<Result> | undefined;
}
