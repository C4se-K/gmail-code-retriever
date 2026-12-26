import { DEMO_ORIGIN } from "./config";
import { runInTab } from "./tab";

/** Runs inside the page, so it can't use anything from outside its own body. */
function readPage(allowedOrigin: string): string | null {
  if (location.origin !== allowedOrigin) return null;
  const input = document.querySelector<HTMLInputElement>("input#sender-email");
  const address = input?.value.trim();
  return address && input?.checkValidity() ? address : null;
}

/**
 * The sender email entered on the demo page, if there is a valid one. Other
 * sites are never read, since they could ask for another service's codes.
 */
export async function readSenderEmail(): Promise<string | undefined> {
  try {
    return (await runInTab(readPage, [DEMO_ORIGIN])) ?? undefined;
  } catch {
    // Some pages can't be read, such as the browser's own settings.
    return undefined;
  }
}
