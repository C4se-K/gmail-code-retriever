import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { TIME_OFFSET_SECONDS } from "../../src/config";
import { fetchRecentEmails } from "../../src/gmail";

const NOW_SECONDS = 1_800_000_000;

const sendMessage = vi.fn();
const fetchMock = vi.fn<(url: string, init: RequestInit) => Promise<Response>>();

/** Answers list requests with these pages of ids, and any other with an email. */
function serveMailbox(pages: string[][]): void {
  fetchMock.mockImplementation(async (address) => {
    const url = new URL(address);
    const id = url.pathname.split("/messages/")[1];
    if (id) return Response.json({ id, payload: { mimeType: "text/plain" } });

    const page = Number(url.searchParams.get("pageToken") ?? 0);
    return Response.json({
      messages: pages[page]?.map((id) => ({ id })),
      nextPageToken: page + 1 < pages.length ? String(page + 1) : undefined,
    });
  });
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"], now: NOW_SECONDS * 1000 });
  sendMessage.mockReset().mockResolvedValue({ token: "fake-token" });
  fetchMock.mockReset();
  vi.stubGlobal("chrome", { runtime: { sendMessage } });
  vi.stubGlobal("fetch", fetchMock);
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

test("the time window is now minus the timespan minus the offset", async () => {
  serveMailbox([[]]);
  await fetchRecentEmails(120);

  const query = new URL(fetchMock.mock.calls[0][0]).searchParams.get("q");
  const cutoff = Number(query?.match(/\bafter:(\d+)/)?.[1]);
  expect(cutoff).toBe(NOW_SECONDS - 120 - TIME_OFFSET_SECONDS);
});

test("emails from every page are collected", async () => {
  // More than one batch of 10, so batching is covered too.
  const pages = [
    Array.from({ length: 13 }, (_, i) => `a${i}`),
    Array.from({ length: 4 }, (_, i) => `b${i}`),
    ["c0"],
  ];
  serveMailbox(pages);

  const emails = await fetchRecentEmails(120);
  expect(emails.map((email) => email.id)).toEqual(pages.flat());
});

test("a 401 from gmail drops the stored token and is reported", async () => {
  fetchMock.mockResolvedValue(
    Response.json({ error: { message: "Invalid Credentials" } }, { status: 401 }),
  );

  await expect(fetchRecentEmails(120)).rejects.toThrow(
    "Gmail request failed (401): Invalid Credentials",
  );
  expect(sendMessage).toHaveBeenCalledWith({ type: "forgetToken" });
});
