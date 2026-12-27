import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import {
  FAST_POLL_DURATION_MS,
  FAST_POLL_INTERVAL_MS,
  POLL_DURATION_MS,
  POLL_INTERVAL_MS,
  SCAN_RANGE_SECONDS,
  SUBMIT_WAIT_MS,
} from "../../src/config";
import {
  countSplitBoxes,
  fillCode,
  findField,
  type FillReport,
} from "../../src/fill";
import {
  archiveEmail,
  fetchRecentEmails,
  type GmailMessage,
} from "../../src/gmail";
import { findCodes, runPipeline, tryCodes } from "../../src/pipeline";
import type { Progress } from "../../src/state";
import { readSkipped, remember } from "../../src/tried";

const settings = vi.hoisted(() => ({ tryOlderCodes: true }));
vi.mock("../../src/config", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../../src/config")>()),
  get TRY_OLDER_CODES() {
    return settings.tryOlderCodes;
  },
}));
vi.mock("../../src/fill", () => ({
  countSplitBoxes: vi.fn(),
  fillCode: vi.fn(),
  findField: vi.fn(),
}));
vi.mock("../../src/gmail", () => ({
  archiveEmail: vi.fn(),
  fetchRecentEmails: vi.fn(),
}));
vi.mock("../../src/tried", () => ({
  readSkipped: vi.fn(),
  remember: vi.fn(),
}));

const TAB_ID = 7;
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

function email(from: string, code: string, date = 0): GmailMessage {
  return {
    id: `email-${code}-${date}`,
    threadId: code,
    snippet: "",
    internalDate: String(date),
    payload: {
      mimeType: "text/plain",
      headers: [{ name: "From", value: from }],
      body: { size: 0, data: btoa(`Your code: ${code}`) },
    },
  };
}

/** Runs tryCodes without really waiting. */
async function run(codes: string[]) {
  const result = tryCodes(TAB_ID, codes, new AbortController().signal);
  await vi.runAllTimersAsync();
  return result;
}

function triedCodes(): string[] {
  return vi.mocked(fillCode).mock.calls.map(([, code]) => code);
}

beforeEach(() => {
  settings.tryOlderCodes = true;
  vi.useFakeTimers();
  vi.mocked(countSplitBoxes).mockReset().mockResolvedValue(undefined);
  vi.mocked(fillCode).mockReset().mockResolvedValue(FILLED);
  vi.mocked(findField).mockReset().mockResolvedValue(FIELD);
  vi.mocked(fetchRecentEmails).mockReset();
  vi.mocked(archiveEmail).mockReset().mockResolvedValue(undefined);
  vi.mocked(readSkipped).mockReset().mockResolvedValue(new Set());
  vi.mocked(remember).mockReset().mockResolvedValue(undefined);
});

afterEach(() => vi.useRealTimers());

test("the last 10 minutes are searched, the page's domain first", async () => {
  vi.mocked(fetchRecentEmails).mockResolvedValue([
    email("a@mail.example.com", "111111", 1000),
    email("b@example.org", "222222", 2000),
  ]);

  const results = await findCodes("https://login.example.com/", 6);
  expect(results.map((result) => result.code)).toEqual([
    "111111",
    "222222",
  ]);
  expect(SCAN_RANGE_SECONDS).toBe(600);
  expect(fetchRecentEmails).toHaveBeenCalledWith(
    SCAN_RANGE_SECONDS,
    undefined,
  );
});

test("stops at the first code when it is accepted", async () => {
  vi.mocked(findField).mockResolvedValue(NO_FIELD);
  expect(await run(["222222", "111111"])).toEqual({
    accepted: "222222",
    rejected: [],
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
  const result = tryCodes(TAB_ID, ["222222"], new AbortController().signal);
  await vi.advanceTimersByTimeAsync(SUBMIT_WAIT_MS - 1);
  expect(findField).not.toHaveBeenCalled();
  await vi.advanceTimersByTimeAsync(1);
  expect(findField).toHaveBeenCalledOnce();
  await result;
});

test("a code that can't be filled is passed over without waiting", async () => {
  vi.mocked(fillCode).mockResolvedValue(NO_FIELD);
  // No timers are run, so this would hang if it waited.
  const { signal } = new AbortController();
  const result = await tryCodes(TAB_ID, ["222222", "111111"], signal);
  expect(result).toEqual({ rejected: [], report: NO_FIELD });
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
  const { signal } = new AbortController();
  await expect(tryCodes(TAB_ID, ["222222", "111111"], signal)).rejects.toThrow(
    "No open page to fill",
  );
  expect(triedCodes()).toEqual(["222222"]);
});

describe("a whole run", () => {
  let updates: Progress[];
  let controller: AbortController;
  let searches: number[];

  /** Answers each search with the next mailbox, and repeats the last one. */
  function serve(...mailboxes: GmailMessage[][]): void {
    vi.mocked(fetchRecentEmails).mockImplementation(async () => {
      searches.push(Date.now());
      return mailboxes[Math.min(searches.length, mailboxes.length) - 1];
    });
  }

  function start(): Promise<void> {
    return runPipeline(
      { tabId: TAB_ID, url: "https://login.example.com/" },
      controller.signal,
      (progress) => updates.push(progress),
    );
  }

  beforeEach(() => {
    updates = [];
    searches = [];
    controller = new AbortController();
  });

  test("a code that arrives later is found and tried in the same tab", async () => {
    serve([], [], [email("a@example.com", "111111")]);
    vi.mocked(findField).mockResolvedValue(NO_FIELD);
    const run = start();
    await vi.runAllTimersAsync();
    await run;

    expect(searches).toHaveLength(3);
    expect(vi.mocked(fillCode).mock.calls).toEqual([[TAB_ID, "111111"]]);
    expect(updates.at(-1)).toEqual({
      domain: "example.com",
      status: "Accepted: 111111",
      codes: ["111111"],
      code: "111111",
      report: FILLED,
    });
  });

  test("the code is passed on as soon as it is found", async () => {
    serve([email("a@example.com", "111111")]);
    const run = start();
    await vi.advanceTimersByTimeAsync(SUBMIT_WAIT_MS / 2);
    expect(updates.at(-1)).toMatchObject({
      status: "Trying codes…",
      code: "111111",
    });
    controller.abort();
    await run;
  });

  test("checks every second for 20 seconds, every 2 until 40, then gives up", async () => {
    expect([FAST_POLL_INTERVAL_MS, FAST_POLL_DURATION_MS]).toEqual([
      1000, 20_000,
    ]);
    expect([POLL_INTERVAL_MS, POLL_DURATION_MS]).toEqual([2000, 40_000]);
    serve([]);
    const run = start();
    await vi.runAllTimersAsync();
    await run;

    const offsets = searches.map((time) => time - searches[0]);
    expect(offsets).toEqual([
      ...Array.from({ length: 20 }, (_, i) => i * 1000),
      ...Array.from({ length: 11 }, (_, i) => 20_000 + i * 2000),
    ]);
    expect(updates.at(-1)?.status).toBe("No code in the last 10 minutes.");
    expect(updates.at(-1)?.code).toBeUndefined();
    // Only the last update says that the time is up.
    expect(updates.filter(({ timedOut }) => timedOut)).toEqual([updates.at(-1)]);
  });

  test("a slow first search, such as a sign-in, doesn't use up the time", async () => {
    vi.mocked(fetchRecentEmails)
      .mockImplementationOnce(async () => {
        await new Promise((resolve) => setTimeout(resolve, 60_000));
        return [];
      })
      .mockResolvedValue([email("a@example.com", "111111")]);
    vi.mocked(findField).mockResolvedValue(NO_FIELD);
    const run = start();
    await vi.runAllTimersAsync();
    await run;
    expect(updates.at(-1)?.status).toBe("Accepted: 111111");
  });

  test("a rejected code is not tried again, a new one is", async () => {
    const old = email("a@example.com", "111111", 1000);
    serve([old], [old], [email("a@example.com", "222222", 2000), old]);
    const run = start();
    await vi.runAllTimersAsync();
    await run;
    expect(triedCodes()).toEqual(["111111", "222222"]);
    // The code stays, so it can still be copied.
    expect(updates.at(-1)).toMatchObject({
      status: "None of the codes worked.",
      code: "222222",
      timedOut: true,
    });
  });

  test("a code is tried again if the page had no field for it yet", async () => {
    serve([email("a@example.com", "111111")]);
    vi.mocked(fillCode).mockResolvedValueOnce(NO_FIELD);
    vi.mocked(findField).mockResolvedValue(NO_FIELD);
    const run = start();
    await vi.runAllTimersAsync();
    await run;
    expect(triedCodes()).toEqual(["111111", "111111"]);
    expect(updates.at(-1)?.status).toBe("Accepted: 111111");
  });

  test("a code that doesn't fit the split boxes is never filled", async () => {
    vi.mocked(countSplitBoxes).mockResolvedValue(6);
    serve([
      email("a@example.com", "2222", 2000),
      email("a@example.com", "111111", 1000),
    ]);
    const run = start();
    await vi.runAllTimersAsync();
    await run;
    expect(countSplitBoxes).toHaveBeenCalledWith(TAB_ID);
    expect(triedCodes()).toEqual(["111111"]);
    expect(updates.at(-1)?.codes).toEqual(["111111"]);
  });

  test("codes of any length are tried without split boxes", async () => {
    serve([
      email("a@example.com", "2222", 2000),
      email("a@example.com", "111111", 1000),
    ]);
    const run = start();
    await vi.runAllTimersAsync();
    await run;
    expect(triedCodes()).toEqual(["2222", "111111"]);
  });

  test("the boxes are counted again for every search", async () => {
    vi.mocked(countSplitBoxes)
      .mockResolvedValueOnce(4)
      .mockResolvedValue(6);
    serve([email("a@example.com", "111111")]);
    vi.mocked(findField).mockResolvedValue(NO_FIELD);
    const run = start();
    await vi.runAllTimersAsync();
    await run;
    expect(searches).toHaveLength(2);
    expect(updates.at(-1)?.status).toBe("Accepted: 111111");
  });

  test("a page that can't be counted doesn't end the run", async () => {
    vi.mocked(countSplitBoxes).mockRejectedValue(new Error("Cannot access page"));
    serve([], [email("a@example.com", "2222")]);
    vi.mocked(findField).mockResolvedValue(NO_FIELD);
    const run = start();
    await vi.runAllTimersAsync();
    await run;
    expect(updates.at(-1)?.status).toBe("Accepted: 2222");
  });

  test("stopping between checks ends it without another update", async () => {
    serve([]);
    const run = start();
    await vi.advanceTimersByTimeAsync(FAST_POLL_INTERVAL_MS / 2);
    const before = updates.length;
    controller.abort();
    // No timers are run, so this would hang if it kept waiting.
    await run;
    expect(searches).toHaveLength(1);
    expect(updates).toHaveLength(before);
  });

  test("stopping between codes leaves the next one untried", async () => {
    serve([
      email("a@example.com", "222222", 2000),
      email("a@example.com", "111111", 1000),
    ]);
    const run = start();
    await vi.advanceTimersByTimeAsync(SUBMIT_WAIT_MS / 2);
    controller.abort();
    await run;
    expect(triedCodes()).toEqual(["222222"]);
  });

  test("only the email with the accepted code is archived", async () => {
    serve([
      email("a@example.com", "222222", 2000),
      email("a@example.com", "111111", 1000),
    ]);
    vi.mocked(findField)
      .mockResolvedValueOnce(FIELD)
      .mockResolvedValueOnce(NO_FIELD);
    const run = start();
    await vi.runAllTimersAsync();
    await run;
    expect(vi.mocked(archiveEmail).mock.calls).toEqual([["email-111111-1000"]]);
  });

  test("if two emails have the accepted code, only the first is archived", async () => {
    // The newest comes from another sender, so it is second in the queue.
    serve([
      email("a@example.org", "111111", 3000),
      email("a@example.com", "111111", 2000),
    ]);
    vi.mocked(findField).mockResolvedValue(NO_FIELD);
    const run = start();
    await vi.runAllTimersAsync();
    await run;
    expect(vi.mocked(archiveEmail).mock.calls).toEqual([["email-111111-2000"]]);
  });

  test("nothing is archived when no code is accepted", async () => {
    serve([email("a@example.com", "111111")]);
    const run = start();
    await vi.runAllTimersAsync();
    await run;
    expect(triedCodes()).toEqual(["111111"]);
    expect(archiveEmail).not.toHaveBeenCalled();
  });

  test("nothing is archived when it is stopped before that", async () => {
    serve([email("a@example.com", "111111")]);
    // Stopped at the last moment, while the page is looked at again.
    vi.mocked(findField).mockImplementation(async () => {
      controller.abort();
      return NO_FIELD;
    });
    const run = start();
    await vi.runAllTimersAsync();
    await run;
    expect(findField).toHaveBeenCalledOnce();
    expect(archiveEmail).not.toHaveBeenCalled();
  });

  test("a code that a slow site accepts late is archived after all", async () => {
    serve([
      email("a@example.com", "222222", 2000),
      email("a@example.com", "111111", 1000),
    ]);
    // One look for each code, then one where the page is still busy.
    vi.mocked(findField)
      .mockResolvedValueOnce(FIELD)
      .mockResolvedValueOnce(FIELD)
      .mockResolvedValueOnce(FIELD)
      .mockResolvedValue(NO_FIELD);
    const run = start();
    await vi.runAllTimersAsync();
    await run;
    expect(triedCodes()).toEqual(["222222", "111111"]);
    expect(updates.at(-1)).toMatchObject({
      status: "Accepted: 111111",
      report: FILLED,
    });
    expect(vi.mocked(archiveEmail).mock.calls).toEqual([["email-111111-1000"]]);
    expect(vi.mocked(remember).mock.calls.at(-1)).toEqual([
      ["email-111111-1000"],
    ]);
  });

  test("the page is looked at every 2 seconds until the run ends", async () => {
    serve([email("a@example.com", "111111")]);
    const looks: number[] = [];
    vi.mocked(findField).mockImplementation(async () => {
      looks.push(Date.now());
      return FIELD;
    });
    const run = start();
    await vi.runAllTimersAsync();
    await run;
    const offsets = looks.map((time) => time - searches[0]);
    expect(offsets).toEqual(Array.from({ length: 20 }, (_, i) => 2000 + i * 2000));
    expect(updates.at(-1)?.status).toBe("None of the codes worked.");
  });

  test("a code that finds no field doesn't replace the one before it", async () => {
    serve([
      email("a@example.com", "222222", 2000),
      email("a@example.com", "111111", 1000),
    ]);
    // The page moves on right after the first look.
    vi.mocked(fillCode)
      .mockResolvedValueOnce(FILLED)
      .mockResolvedValue(NO_FIELD);
    vi.mocked(findField)
      .mockResolvedValueOnce(FIELD)
      .mockResolvedValue(NO_FIELD);
    const run = start();
    await vi.runAllTimersAsync();
    await run;
    expect(updates.at(-1)).toMatchObject({
      status: "Accepted: 222222",
      report: FILLED,
    });
    expect(vi.mocked(archiveEmail).mock.calls).toEqual([["email-222222-2000"]]);
  });

  test("a new code isn't filled in once the page has moved on", async () => {
    const old = email("a@example.com", "111111", 1000);
    serve([old], [email("a@example.com", "222222", 2000), old]);
    vi.mocked(findField)
      .mockResolvedValueOnce(FIELD)
      .mockResolvedValue(NO_FIELD);
    const run = start();
    await vi.runAllTimersAsync();
    await run;
    expect(triedCodes()).toEqual(["111111"]);
    expect(vi.mocked(archiveEmail).mock.calls).toEqual([["email-111111-1000"]]);
  });

  test("nothing is archived when it is stopped during a later look", async () => {
    serve([email("a@example.com", "111111")]);
    vi.mocked(findField)
      .mockResolvedValueOnce(FIELD)
      .mockImplementation(async () => {
        controller.abort();
        return NO_FIELD;
      });
    const run = start();
    await vi.runAllTimersAsync();
    await run;
    expect(findField).toHaveBeenCalledTimes(2);
    expect(archiveEmail).not.toHaveBeenCalled();
  });

  test("a failed archiving is shown next to the accepted code", async () => {
    serve([email("a@example.com", "111111")]);
    vi.mocked(findField).mockResolvedValue(NO_FIELD);
    vi.mocked(archiveEmail).mockRejectedValue(new Error("No connection"));
    const run = start();
    await vi.runAllTimersAsync();
    await run;
    expect(archiveEmail).toHaveBeenCalledOnce();
    expect(updates.at(-1)).toMatchObject({
      status: "Accepted: 111111",
      error: "Could not archive the email: No connection",
    });
  });

  test("a skipped email is shown, but its code is not tried", async () => {
    vi.mocked(readSkipped).mockResolvedValue(new Set(["email-222222-2000"]));
    serve([
      email("a@example.com", "222222", 2000),
      email("a@example.com", "111111", 1000),
    ]);
    const run = start();
    await vi.runAllTimersAsync();
    await run;
    expect(readSkipped).toHaveBeenCalledWith("example.com");
    expect(triedCodes()).toEqual(["111111"]);
    expect(updates.at(-1)?.codes).toEqual(["222222", "111111"]);
  });

  test("a new email with a skipped email's code is tried and archived", async () => {
    // The skipped one is first in the queue, so it must not be archived instead.
    vi.mocked(readSkipped).mockResolvedValue(new Set(["email-111111-1000"]));
    serve([
      email("a@example.com", "111111", 1000),
      email("a@example.org", "111111", 2000),
    ]);
    vi.mocked(findField).mockResolvedValue(NO_FIELD);
    const run = start();
    await vi.runAllTimersAsync();
    await run;
    expect(triedCodes()).toEqual(["111111"]);
    expect(vi.mocked(remember).mock.calls).toEqual([[["email-111111-2000"]]]);
    expect(vi.mocked(archiveEmail).mock.calls).toEqual([["email-111111-2000"]]);
  });

  test("rejected emails are remembered for the site, accepted ones for all", async () => {
    serve([
      email("a@example.com", "222222", 3000),
      email("a@example.com", "222222", 2000),
      email("a@example.com", "111111", 1000),
    ]);
    vi.mocked(findField)
      .mockResolvedValueOnce(FIELD)
      .mockResolvedValueOnce(NO_FIELD);
    const run = start();
    await vi.runAllTimersAsync();
    await run;
    expect(vi.mocked(remember).mock.calls).toEqual([
      [["email-222222-3000", "email-222222-2000"], "example.com"],
      [["email-111111-1000"]],
    ]);
  });

  test("a rejection is remembered even if the run is stopped after it", async () => {
    serve([
      email("a@example.com", "222222", 2000),
      email("a@example.com", "111111", 1000),
    ]);
    const run = start();
    await vi.advanceTimersByTimeAsync(SUBMIT_WAIT_MS * 1.5);
    controller.abort();
    await run;
    expect(vi.mocked(remember).mock.calls).toEqual([
      [["email-222222-2000"], "example.com"],
    ]);
  });

  test.each([
    ["not remembered if the button wasn't clicked", "Verify", 0],
    ["remembered if there is no button", undefined, 1],
  ])("a rejected code is %s", async (_title, button, times) => {
    vi.mocked(fillCode).mockResolvedValue({ ...FILLED, clicked: false, button });
    serve([email("a@example.com", "111111")]);
    const run = start();
    await vi.runAllTimersAsync();
    await run;
    expect(triedCodes()).toEqual(["111111"]);
    expect(remember).toHaveBeenCalledTimes(times);
  });

  describe("with older codes turned off", () => {
    beforeEach(() => {
      settings.tryOlderCodes = false;
    });

    test("this is how the extension is built", async () => {
      const config = await vi.importActual<typeof import("../../src/config")>(
        "../../src/config",
      );
      expect(config.TRY_OLDER_CODES).toBe(false);
    });

    test("only the newest code is tried, but all are listed", async () => {
      serve([
        email("a@example.com", "222222", 2000),
        email("a@example.com", "111111", 1000),
      ]);
      const run = start();
      await vi.runAllTimersAsync();
      await run;
      expect(searches.length).toBeGreaterThan(1);
      expect(triedCodes()).toEqual(["222222"]);
      expect(updates.at(-1)).toMatchObject({
        status: "None of the codes worked.",
        codes: ["222222", "111111"],
      });
      expect(archiveEmail).not.toHaveBeenCalled();
    });

    test("the site's own code is tried, not a newer one from elsewhere", async () => {
      serve([
        email("a@example.org", "222222", 2000),
        email("a@example.com", "111111", 1000),
      ]);
      const run = start();
      await vi.runAllTimersAsync();
      await run;
      expect(triedCodes()).toEqual(["111111"]);
    });

    test("a used code isn't replaced by an older one", async () => {
      vi.mocked(readSkipped).mockResolvedValue(new Set(["email-222222-2000"]));
      serve([
        email("a@example.com", "222222", 2000),
        email("a@example.com", "111111", 1000),
      ]);
      const run = start();
      await vi.runAllTimersAsync();
      await run;
      expect(fillCode).not.toHaveBeenCalled();
      expect(updates.every(({ code }) => code === undefined)).toBe(true);
      expect(updates.at(-1)?.timedOut).toBe(true);
    });

    test("a newer code that arrives later is tried and archived", async () => {
      const old = email("a@example.com", "111111", 1000);
      serve([old], [email("a@example.com", "222222", 2000), old]);
      // The old code fails, also when looked at again before the new one.
      vi.mocked(findField)
        .mockResolvedValueOnce(FIELD)
        .mockResolvedValueOnce(FIELD)
        .mockResolvedValue(NO_FIELD);
      const run = start();
      await vi.runAllTimersAsync();
      await run;
      expect(triedCodes()).toEqual(["111111", "222222"]);
      expect(vi.mocked(archiveEmail).mock.calls).toEqual([
        ["email-222222-2000"],
      ]);
    });
  });

  test("an error ends the run and is shown", async () => {
    vi.mocked(fetchRecentEmails).mockRejectedValue(new Error("No connection"));
    await start();
    expect(updates.at(-1)).toMatchObject({
      status: undefined,
      error: "No connection",
    });
  });
});
