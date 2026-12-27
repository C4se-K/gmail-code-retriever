// Remembers between runs which emails hold a code that is no use any more.

interface TriedEmail {
  emailId: string;
  /** The site that rejected the code. Undefined if the code was accepted. */
  site?: string;
}

/**
 * In `chrome.storage.session`, so it is forgotten when the browser closes. Holds
 * no codes, and a new email with the same digits still counts as new.
 */
const TRIED_KEY = "triedEmails";

async function readTried(): Promise<TriedEmail[]> {
  const items = await chrome.storage.session.get(TRIED_KEY);
  return (items[TRIED_KEY] as TriedEmail[] | undefined) ?? [];
}

/** IDs of the emails whose code was accepted anywhere or rejected on this site. */
export async function readSkipped(site: string): Promise<Set<string>> {
  const tried = await readTried();
  return new Set(
    tried
      .filter((email) => email.site === undefined || email.site === site)
      .map(({ emailId }) => emailId),
  );
}

/** With a site, the emails are skipped only there. Without one, everywhere. */
export async function remember(
  emailIds: string[],
  site?: string,
): Promise<void> {
  const added = emailIds.map((emailId) => ({ emailId, site }));
  const tried = [...(await readTried()), ...added];
  await chrome.storage.session.set({ [TRIED_KEY]: tried });
}
