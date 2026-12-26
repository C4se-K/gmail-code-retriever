import type { GmailMessage, GmailMessagePart } from "./gmail";

export interface Sender {
  email: string;
  domain: string;
}

export interface CheckResult {
  sender: Sender;
  /** Text, not a number, so leading zeros are kept. Undefined if none was found. */
  code?: string;
}

/** The digits that follow the word "code", as in "Your code: 123456". */
const CODE_AFTER_WORD = /\bcode\b\D{0,60}?(?<![\w-])(\d{4,8})(?![\w-])/i;
/** The other order, as in "123456 is your code". */
const CODE_BEFORE_WORD =
  /(?<![\w-])(\d{4,8})(?![\w-])\s+is your\b\D{0,40}?\bcode\b/i;

function getHeader(email: GmailMessage, name: string): string {
  const header = email.payload.headers?.find(
    (candidate) => candidate.name.toLowerCase() === name,
  );
  return header?.value ?? "";
}

/** Reads the From header, either "Name <user@domain>" or "user@domain". */
function getSender(email: GmailMessage): Sender {
  const from = getHeader(email, "from");
  const address = (from.match(/<([^<>]*)>\s*$/)?.[1] ?? from)
    .trim()
    .toLowerCase();
  return { email: address, domain: address.slice(address.lastIndexOf("@") + 1) };
}

function decodeBody(data: string): string {
  const binary = atob(data.replace(/-/g, "+").replace(/_/g, "/"));
  const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));
  return new TextDecoder().decode(bytes);
}

/** Text of every body part of the given type. Attachments are skipped. */
function getBodies(part: GmailMessagePart, mimeType: string): string[] {
  const nested = (part.parts ?? []).flatMap((child) =>
    getBodies(child, mimeType),
  );
  if (part.mimeType !== mimeType || part.filename || !part.body?.data) {
    return nested;
  }
  return [decodeBody(part.body.data), ...nested];
}

/** Drops everything a reader doesn't see, since it is full of other numbers. */
function htmlToText(html: string): string {
  return html
    .replace(/<!--[\s\S]*?-->/g, " ")
    .replace(/<(head|style|script)\b[\s\S]*?<\/\1\s*>/gi, " ")
    .replace(/<[^>]*>/g, " ")
    .replace(/&#?\w+;/g, " ");
}

function findCode(email: GmailMessage): string | undefined {
  const texts = [
    ...getBodies(email.payload, "text/plain"),
    ...getBodies(email.payload, "text/html").map(htmlToText),
    getHeader(email, "subject"),
  ];
  for (const text of texts) {
    // Collapsed, so layout doesn't count towards the distance to "code".
    const line = text.replace(/\s+/g, " ");
    const match = line.match(CODE_AFTER_WORD) ?? line.match(CODE_BEFORE_WORD);
    if (match) return match[1];
  }
  return undefined;
}

/** Stub: will check that the sender is similar to `domain`. Always passes. */
function senderMatchesDomain(sender: Sender, domain: string): boolean {
  return true;
}

/** Stub: will check that the code has `n` digits. Always passes. */
function codeMatchesLength(code: string, n: number): boolean {
  return true;
}

/**
 * Looks for a verification code in each email. `n` is the expected code
 * length, `domain` the URL the popup was opened on.
 */
export function check(
  emails: GmailMessage[],
  n: number,
  domain: string,
): CheckResult[] {
  const results: CheckResult[] = [];
  for (const email of emails) {
    const sender = getSender(email);
    if (!senderMatchesDomain(sender, domain)) continue;

    const code = findCode(email);
    if (code !== undefined && !codeMatchesLength(code, n)) continue;

    results.push({ sender, code });
  }
  return results;
}
