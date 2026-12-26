import { forgetToken, getToken } from "./auth";
import { TIME_OFFSET_SECONDS } from "./config";
import { isTimelineOn, logCheck, logReceived } from "./timeline"; // TEMPORARY

const MESSAGES_URL = "https://gmail.googleapis.com/gmail/v1/users/me/messages";
/** Messages fetched at once, kept low to stay clear of Gmail's rate limits. */
const BATCH_SIZE = 10;

export interface GmailMessagePart {
  mimeType: string;
  filename?: string;
  headers?: { name: string; value: string }[];
  /** `data` is base64url encoded. */
  body?: { size: number; data?: string; attachmentId?: string };
  parts?: GmailMessagePart[];
}

export interface GmailMessage {
  id: string;
  threadId: string;
  labelIds?: string[];
  snippet: string;
  /** When Gmail received the message, in epoch milliseconds. */
  internalDate: string;
  payload: GmailMessagePart;
}

interface MessageList {
  messages?: { id: string }[];
  nextPageToken?: string;
}

/** Sends a POST if there is a body, otherwise a GET. */
async function requestJson<T>(
  url: string,
  token: string,
  body?: object,
): Promise<T> {
  const headers: Record<string, string> = { Authorization: `Bearer ${token}` };
  if (body) headers["Content-Type"] = "application/json";
  const response = await fetch(url, {
    method: body ? "POST" : "GET",
    headers,
    body: body && JSON.stringify(body),
  });
  if (!response.ok) {
    // The token was rejected, so the next click has to sign in again.
    if (response.status === 401) await forgetToken();
    const answer = await response.json().catch(() => null);
    const reason = answer?.error?.message ?? response.statusText;
    throw new Error(`Gmail request failed (${response.status}): ${reason}`);
  }
  return response.json();
}

async function listMessageIds(query: string, token: string): Promise<string[]> {
  const ids: string[] = [];
  let pageToken: string | undefined;
  do {
    const params = new URLSearchParams({
      q: query,
      includeSpamTrash: "true",
      maxResults: "500",
    });
    if (pageToken) params.set("pageToken", pageToken);
    const page = await requestJson<MessageList>(
      `${MESSAGES_URL}?${params}`,
      token,
    );
    ids.push(...(page.messages ?? []).map((message) => message.id));
    pageToken = page.nextPageToken;
  } while (pageToken);
  return ids;
}

/**
 * Returns the full content of every received email, including spam, newer than
 * current time - timespanSeconds - TIME_OFFSET_SECONDS. Emails already in
 * `known` aren't downloaded again, and new ones are added to it.
 */
export async function fetchRecentEmails(
  timespanSeconds: number,
  known = new Map<string, GmailMessage>(),
): Promise<GmailMessage[]> {
  // Taken before sign-in, so time spent on the consent screen doesn't shift it.
  const nowSeconds = Math.floor(Date.now() / 1000);
  const cutoff = Math.floor(nowSeconds - timespanSeconds - TIME_OFFSET_SECONDS);

  const token = await getToken();
  // TEMPORARY: the same moment without a search, to compare the two.
  const plainList = isTimelineOn()
    ? requestJson<MessageList>(
        `${MESSAGES_URL}?maxResults=10&includeSpamTrash=true`,
        token,
      ).catch(() => undefined)
    : undefined;
  const ids = await listMessageIds(
    `after:${cutoff} -in:sent -in:drafts -in:trash`,
    token,
  );
  if (plainList) {
    const list = await plainList;
    logCheck(ids, list && (list.messages ?? []).map(({ id }) => id));
  }

  const missing = ids.filter((id) => !known.has(id));
  for (let i = 0; i < missing.length; i += BATCH_SIZE) {
    const batch = missing.slice(i, i + BATCH_SIZE);
    const emails = await Promise.all(
      batch.map((id) =>
        requestJson<GmailMessage>(`${MESSAGES_URL}/${id}?format=full`, token),
      ),
    );
    batch.forEach((id, index) => known.set(id, emails[index]));
    emails.forEach((email) => logReceived(email.id, email.internalDate)); // TEMPORARY
  }
  return ids.map((id) => known.get(id)!);
}

/**
 * Takes this one email out of the inbox or spam, which leaves it in All Mail.
 * Other emails in the same conversation stay where they are.
 */
export async function archiveEmail(id: string): Promise<void> {
  const token = await getToken();
  await requestJson<GmailMessage>(`${MESSAGES_URL}/${id}/modify`, token, {
    removeLabelIds: ["INBOX", "SPAM"],
  });
}
