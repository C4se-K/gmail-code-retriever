import { getDomain } from "tldts";
import { findCode, getSender, type CheckResult, type Sender } from "./check";
import { COMPANY_GROUPS, PUBLIC_MAILBOXES } from "./companies";
import type { GmailMessage } from "./gmail";

export interface QueuedCode extends CheckResult {
  /** Whether the sender belongs to the website the code is for. */
  confirmed: boolean;
}

/**
 * The part of a host that someone registered, such as "github.com" for
 * "login.github.com". Null for hosts without one, such as "localhost".
 */
function getRegistrableDomain(urlOrHost: string): string | null {
  // Private suffixes keep apart sites that share a host, as on github.io.
  return getDomain(urlOrHost, { allowPrivateDomains: true });
}

/** Whether the sender's domain is the website's own, or its company's. */
export function isSenderOfSite(pageUrl: string, sender: Sender): boolean {
  if (PUBLIC_MAILBOXES.has(sender.domain)) return false;

  const site = getRegistrableDomain(pageUrl);
  const from = getRegistrableDomain(sender.domain);
  if (site === null || from === null) return false;

  return (
    site === from ||
    COMPANY_GROUPS.some((group) => group.includes(site) && group.includes(from))
  );
}

/**
 * Lists every code in the emails. Codes whose sender belongs to the website
 * come first, and both groups are newest first.
 */
export function queueCodes(
  emails: GmailMessage[],
  pageUrl: string,
): QueuedCode[] {
  const newestFirst = [...emails].sort(
    (a, b) => Number(b.internalDate) - Number(a.internalDate),
  );
  const confirmed: QueuedCode[] = [];
  const unconfirmed: QueuedCode[] = [];
  for (const email of newestFirst) {
    const code = findCode(email);
    if (code === undefined) continue;

    const sender = getSender(email);
    if (isSenderOfSite(pageUrl, sender)) {
      confirmed.push({ sender, code, confirmed: true });
    } else {
      unconfirmed.push({ sender, code, confirmed: false });
    }
  }
  return [...confirmed, ...unconfirmed];
}
