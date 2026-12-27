import type { GmailMessage, GmailMessagePart } from "./gmail";

export interface Sender {
  email: string;
  domain: string;
}

const CODE_WORD = String.raw`\b(?:(?:pass)?codes?|otp|pin|one[- ]time password)\b`;
const CODE = String.raw`(?<![\w-])(\d{4,8})(?![\w-])`;
const YEAR = String.raw`(?:19|20)\d{2}(?!\d)`;
const DURATION = String.raw`\d{1,3}\s?(?:seconds?|secs?|minutes?|mins?|hours?|hrs?|days?)\b`;

/** In the order they are tried, the clearest wording first. */
const CODE_PATTERNS = [
  // "123456 is your code", "Use 123456 as your verification code"
  String.raw`${CODE}\s+(?:is|as) (?:your|the)\b\D{0,40}?${CODE_WORD}`,
  // "Your code: 123456". This close to the word, even 2026 is a code.
  String.raw`${CODE_WORD}(?: is)?\s?:?\s?${CODE}`,
  // "Your code expires in 10 minutes: 123456"
  String.raw`${CODE_WORD}(?:${DURATION}|\D){0,60}?(?!${YEAR})${CODE}`,
].map((pattern) => new RegExp(pattern, "i"));

function getHeader(email: GmailMessage, name: string): string {
  const header = email.payload.headers?.find(
    (candidate) => candidate.name.toLowerCase() === name,
  );
  return header?.value ?? "";
}

/** Reads the From header, either "Name <user@domain>" or "user@domain". */
export function getSender(email: GmailMessage): Sender {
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

export function findCode(email: GmailMessage): string | undefined {
  const texts = [
    ...getBodies(email.payload, "text/plain"),
    ...getBodies(email.payload, "text/html").map(htmlToText),
    getHeader(email, "subject"),
  ];
  for (const text of texts) {
    // Collapsed, so layout doesn't count towards the distance to "code".
    const line = text.replace(/\s+/g, " ");
    for (const pattern of CODE_PATTERNS) {
      const match = line.match(pattern);
      if (match) return match[1];
    }
  }
  return undefined;
}

/** Whether the code has `n` digits. */
export function codeMatchesLength(code: string, n: number): boolean {
  return code.length === n;
}
