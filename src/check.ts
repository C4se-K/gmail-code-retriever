import type { GmailMessage } from "./gmail";

/**
 * Will find the verification code. For now it only reports what it was given.
 * `n` is the expected code length, `domain` the URL the popup was opened on.
 */
export function check(
  emails: GmailMessage[],
  n: number,
  domain: string,
): string {
  return `Emails: ${emails.length}, n: ${n}, domain: ${domain}`;
}
