import { readFileSync } from "node:fs";
import type { GmailMessage, GmailMessagePart } from "../../src/gmail";

type Header = { name: string; value: string };

function decodeQuotedPrintable(text: string): Buffer {
  const binary = text
    .replace(/[ \t]*=\r?\n/g, "")
    .replace(/=([0-9a-f]{2})/gi, (_, hex) =>
      String.fromCharCode(parseInt(hex, 16)),
    );
  return Buffer.from(binary, "latin1");
}

/** Decodes words like "=?UTF-8?B?...?=", which Gmail returns as plain text. */
function decodeHeader(value: string): string {
  return value
    .replace(/(\?=)\s+(?==\?)/g, "$1")
    .replace(
      /=\?([^?]+)\?([bq])\?([^?]*)\?=/gi,
      (_, charset: string, encoding: string, text: string) => {
        const bytes =
          encoding.toLowerCase() === "b"
            ? Buffer.from(text, "base64")
            : decodeQuotedPrintable(text.replace(/_/g, " "));
        return new TextDecoder(charset).decode(bytes);
      },
    );
}

function parseHeaders(text: string): Header[] {
  return text
    .replace(/\r?\n(?=[ \t])/g, "")
    .split(/\r?\n/)
    .filter((line) => line.includes(":"))
    .map((line) => {
      const colon = line.indexOf(":");
      return {
        name: line.slice(0, colon),
        value: decodeHeader(line.slice(colon + 1).trim()),
      };
    });
}

function getParameter(header: string, name: string): string | undefined {
  const match = header.match(
    new RegExp(`;\\s*${name}=(?:"([^"]*)"|([^;\\s]+))`, "i"),
  );
  return match?.[1] ?? match?.[2];
}

/** Splits a multipart body at its boundary lines. */
function splitParts(body: string, boundary: string): string[] {
  const parts: string[][] = [];
  for (const line of body.split(/\r?\n/)) {
    const marker = line.trimEnd();
    if (marker === `--${boundary}--`) break;
    if (marker === `--${boundary}`) parts.push([]);
    else parts.at(-1)?.push(line);
  }
  return parts.map((lines) => lines.join("\r\n"));
}

function parsePart(raw: string): GmailMessagePart {
  const blank = raw.match(/^\r?\n|\r?\n\r?\n/);
  const end = blank?.index ?? raw.length;
  const headers = parseHeaders(raw.slice(0, end));
  const content = raw.slice(end + (blank?.[0].length ?? 0));

  const getHeader = (name: string) =>
    headers.find((header) => header.name.toLowerCase() === name)?.value ?? "";
  const contentType = getHeader("content-type") || "text/plain";
  const part = {
    mimeType: contentType.split(";")[0].trim().toLowerCase(),
    filename:
      getParameter(getHeader("content-disposition"), "filename") ??
      getParameter(contentType, "name") ??
      "",
    headers,
  };

  if (part.mimeType.startsWith("multipart/")) {
    const boundary = getParameter(contentType, "boundary");
    if (!boundary) throw new Error("Multipart email without a boundary");
    const parts = splitParts(content, boundary).map(parsePart);
    if (parts.length === 0) throw new Error("Multipart email without parts");
    return { ...part, body: { size: 0 }, parts };
  }

  const encoding = getHeader("content-transfer-encoding").toLowerCase();
  let bytes: Buffer = Buffer.from(content, "latin1");
  if (encoding === "base64") bytes = Buffer.from(content, "base64");
  if (encoding === "quoted-printable") bytes = decodeQuotedPrintable(content);
  if (part.mimeType.startsWith("text/")) {
    const charset = getParameter(contentType, "charset") ?? "utf-8";
    bytes = Buffer.from(new TextDecoder(charset).decode(bytes), "utf-8");
  }
  return {
    ...part,
    body: { size: bytes.length, data: bytes.toString("base64url") },
  };
}

/** Reads an .eml file into the format that the Gmail fetcher returns. */
export function readEml(path: string): GmailMessage {
  return {
    id: "test",
    threadId: "test",
    snippet: "",
    internalDate: "0",
    // latin1 keeps every byte as one character until the charset is known.
    payload: parsePart(readFileSync(path, "latin1")),
  };
}
