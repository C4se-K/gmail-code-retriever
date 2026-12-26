import { getDomain } from "tldts";
import { codeMatchesLength, findCode, getSender, type Sender } from "./check";
import { COMPANY_GROUPS, PUBLIC_MAILBOXES } from "./companies";
import type { GmailMessage } from "./gmail";

export interface QueuedCode {
  /** The email the code came from. */
  emailId: string;
  sender: Sender;
  /** Text, not a number, so leading zeros are kept. */
  code: string;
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

/** The domain the senders are compared with, or the host if it has none. */
export function getSiteName(pageUrl: string): string {
  return getRegistrableDomain(pageUrl) ?? new URL(pageUrl).hostname;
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
 * come first, and both groups are newest first. Codes that don't have
 * `n` digits are skipped, unless `n` is unknown.
 */
export function queueCodes(
  emails: GmailMessage[],
  pageUrl: string,
  n: number | undefined,
): QueuedCode[] {
  const newestFirst = [...emails].sort(
    (a, b) => Number(b.internalDate) - Number(a.internalDate),
  );
  const confirmed: QueuedCode[] = [];
  const unconfirmed: QueuedCode[] = [];
  for (const email of newestFirst) {
    const code = findCode(email);
    if (code === undefined) continue;
    if (n !== undefined && !codeMatchesLength(code, n)) continue;

    const emailId = email.id;
    const sender = getSender(email);
    if (isSenderOfSite(pageUrl, sender)) {
      confirmed.push({ emailId, sender, code, confirmed: true });
    } else {
      unconfirmed.push({ emailId, sender, code, confirmed: false });
    }
  }
  return [...confirmed, ...unconfirmed];
}
