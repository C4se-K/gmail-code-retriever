import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { SCAN_RANGE_SECONDS, SUBMIT_WAIT_MS } from "../../src/config";
import { fillCode, findField, type FillReport } from "../../src/fill";
import { fetchRecentEmails } from "../../src/gmail";
import { findCodes, tryCodes } from "../../src/pipeline";

vi.mock("../../src/fill", () => ({ fillCode: vi.fn(), findField: vi.fn() }));
vi.mock("../../src/gmail", () => ({ fetchRecentEmails: vi.fn() }));

const FIELD: FillReport = {
  input: "single",
  boxes: 1,
  hints: true,
  filled: false,
  clicked: false,
};
const FILLED: FillReport = { ...FIELD, filled: true, clicked: true };
const NO_FIELD: FillReport = {
  boxes: 0,
  hints: false,
  filled: false,
  clicked: false,
};

/** Runs tryCodes without really waiting. */
async function run(codes: string[]) {
  const result = tryCodes(codes);
  await vi.runAllTimersAsync();
  return result;
}

function triedCodes(): string[] {
  return vi.mocked(fillCode).mock.calls.map(([code]) => code);
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.mocked(fillCode).mockReset().mockResolvedValue(FILLED);
  vi.mocked(findField).mockReset().mockResolvedValue(FIELD);
  vi.mocked(fetchRecentEmails).mockReset();
});

afterEach(() => vi.useRealTimers());

test("the last 10 minutes are searched, the page's domain first", async () => {
  const email = (from: string, code: string, date: number) => ({
    id: code,
    threadId: code,
    snippet: "",
    internalDate: String(date),
    payload: {
      mimeType: "text/plain",
      headers: [{ name: "From", value: from }],
      body: { size: 0, data: btoa(`Your code: ${code}`) },
    },
  });
  vi.mocked(fetchRecentEmails).mockResolvedValue([
    email("a@mail.example.com", "111111", 1000),
    email("b@example.org", "222222", 2000),
  ]);

  const results = await findCodes("https://login.example.com/");
  expect(results.map((result) => result.code)).toEqual([
    "111111",
    "222222",
  ]);
  expect(SCAN_RANGE_SECONDS).toBe(600);
  expect(fetchRecentEmails).toHaveBeenCalledWith(SCAN_RANGE_SECONDS);
});

test("stops at the first code when it is accepted", async () => {
  vi.mocked(findField).mockResolvedValue(NO_FIELD);
  expect(await run(["222222", "111111"])).toEqual({
    accepted: "222222",
    report: FILLED,
  });
  expect(triedCodes()).toEqual(["222222"]);
});

test("falls back to the older code when the newest fails", async () => {
  vi.mocked(findField)
    .mockResolvedValueOnce(FIELD)
    .mockResolvedValueOnce(NO_FIELD);
  expect((await run(["222222", "111111"])).accepted).toBe("111111");
  expect(triedCodes()).toEqual(["222222", "111111"]);
});

test("reports no accepted code when all fail", async () => {
  expect((await run(["222222", "111111"])).accepted).toBeUndefined();
  expect(triedCodes()).toEqual(["222222", "111111"]);
});

test("the page gets the full wait before it is looked at again", async () => {
  const result = tryCodes(["222222"]);
  await vi.advanceTimersByTimeAsync(SUBMIT_WAIT_MS - 1);
  expect(findField).not.toHaveBeenCalled();
  await vi.advanceTimersByTimeAsync(1);
  expect(findField).toHaveBeenCalledOnce();
  await result;
});

test("a code that can't be filled is passed over without waiting", async () => {
  vi.mocked(fillCode).mockResolvedValue(NO_FIELD);
  // No timers are run, so this would hang if it waited.
  const result = await tryCodes(["222222", "111111"]);
  expect(result).toEqual({ report: NO_FIELD });
  expect(triedCodes()).toEqual(["222222", "111111"]);
});

test("a repeated code is tried once", async () => {
  await run(["222222", "222222", "111111"]);
  expect(triedCodes()).toEqual(["222222", "111111"]);
});

test("a different kind of field afterwards means the page moved on", async () => {
  vi.mocked(findField).mockResolvedValue({ ...FIELD, hints: false });
  expect((await run(["222222", "111111"])).accepted).toBe("222222");
});

test("a page that can't be read after filling counts as accepted", async () => {
  vi.mocked(findField).mockRejectedValue(new Error("Cannot access page"));
  expect((await run(["222222", "111111"])).accepted).toBe("222222");
});

test("an error while filling stops and is passed on", async () => {
  vi.mocked(fillCode).mockRejectedValue(new Error("No open page to fill"));
  await expect(tryCodes(["222222", "111111"])).rejects.toThrow(
    "No open page to fill",
  );
  expect(triedCodes()).toEqual(["222222"]);
});
