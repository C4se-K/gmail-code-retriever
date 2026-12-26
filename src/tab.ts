/**
 * Runs a function inside the page the popup was opened on. The function can't
 * use anything defined outside its own body.
 */
export async function runInTab<Args extends unknown[], Result>(
  func: (...args: Args) => Result,
  args: Args,
): Promise<Awaited<Result> | undefined> {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (tab?.id === undefined) throw new Error("No open page");

  const [injection] = await chrome.scripting.executeScript({
    target: { tabId: tab.id },
    func,
    args,
  });
  return injection?.result as Awaited<Result> | undefined;
}
