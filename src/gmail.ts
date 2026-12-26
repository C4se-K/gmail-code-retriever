import type { AuthRequest, AuthResponse } from "./background";
import { TIME_OFFSET_SECONDS } from "./config";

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

function askBackground(request: AuthRequest): Promise<AuthResponse> {
  return chrome.runtime.sendMessage(request);
}

async function getToken(): Promise<string> {
  const { token, error } = await askBackground({ type: "getToken" });
  if (!token) throw new Error(error ?? "Google sign-in returned no token");
  return token;
}

async function getJson<T>(url: string, token: string): Promise<T> {
  const response = await fetch(url, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!response.ok) {
    // The token was rejected, so the next click has to sign in again.
    if (response.status === 401) await askBackground({ type: "forgetToken" });
    const body = await response.json().catch(() => null);
    const reason = body?.error?.message ?? response.statusText;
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
    const page = await getJson<MessageList>(`${MESSAGES_URL}?${params}`, token);
    ids.push(...(page.messages ?? []).map((message) => message.id));
    pageToken = page.nextPageToken;
  } while (pageToken);
  return ids;
}

/**
 * Returns the full content of every received email, including spam, newer than
 * current time - timespanSeconds - TIME_OFFSET_SECONDS.
 */
export async function fetchRecentEmails(
  timespanSeconds: number,
): Promise<GmailMessage[]> {
  // Taken before sign-in, so time spent on the consent screen doesn't shift it.
  const nowSeconds = Math.floor(Date.now() / 1000);
  const cutoff = Math.floor(nowSeconds - timespanSeconds - TIME_OFFSET_SECONDS);

  const token = await getToken();
  const ids = await listMessageIds(
    `after:${cutoff} -in:sent -in:drafts -in:trash`,
    token,
  );

  const emails: GmailMessage[] = [];
  for (let i = 0; i < ids.length; i += BATCH_SIZE) {
    const batch = ids.slice(i, i + BATCH_SIZE);
    emails.push(
      ...(await Promise.all(
        batch.map((id) =>
          getJson<GmailMessage>(`${MESSAGES_URL}/${id}?format=full`, token),
        ),
      )),
    );
  }
  return emails;
}
