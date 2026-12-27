import {
  POLL_DURATION_MS,
  POLL_INTERVAL_MS,
  SCAN_RANGE_SECONDS,
  SUBMIT_WAIT_MS,
} from "./config";
import {
  countSplitBoxes,
  fillCode,
  findField,
  type FillReport,
} from "./fill";
import { archiveEmail, fetchRecentEmails, type GmailMessage } from "./gmail";
import { getSiteName, queueCodes, type QueuedCode } from "./match";
import type { Progress } from "./state";
import type { OpenPage } from "./tab";
import { readSkipped, remember } from "./tried";

export interface TryResult {
  /** Undefined if no code worked. */
  accepted?: string;
  /** Codes that were filled in, but that the page didn't accept. */
  rejected: string[];
  /** What happened on the page with the last code tried. */
  report?: FillReport;
}

function getErrorText(cause: unknown): string {
  return cause instanceof Error ? cause.message : String(cause);
}

/** Ends early when the signal is aborted. */
function wait(ms: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve) => {
    // An earlier abort sends no event any more.
    if (signal.aborted) return resolve();
    function finish() {
      clearTimeout(timer);
      signal.removeEventListener("abort", finish);
      resolve();
    }
    const timer = setTimeout(finish, ms);
    signal.addEventListener("abort", finish);
  });
}

/**
 * Recent codes in the order to try them on this page. `n` is the code length,
 * if known. `known` keeps the emails between searches.
 */
export async function findCodes(
  pageUrl: string,
  n: number | undefined,
  known?: Map<string, GmailMessage>,
): Promise<QueuedCode[]> {
  const emails = await fetchRecentEmails(SCAN_RANGE_SECONDS, known);
  return queueCodes(emails, pageUrl, n);
}

/** The code length the page asks for, or undefined if it can't be told. */
async function readCodeLength(tabId: number): Promise<number | undefined> {
  try {
    return await countSplitBoxes(tabId);
  } catch {
    // The search goes on. If there is a code, filling it reports the error.
    return undefined;
  }
}

/** Whether the page still asks for a code in the field that was just filled. */
async function isStillAsking(
  tabId: number,
  code: string,
  before: FillReport,
): Promise<boolean> {
  let after: FillReport;
  try {
    after = await findField(tabId, code);
  } catch {
    // Access ends when the tab moves to another site, so the page moved on.
    return false;
  }
  // Compared, so an unrelated field on the next page isn't taken for this one.
  return (
    after.input !== undefined &&
    after.input === before.input &&
    after.boxes === before.boxes &&
    after.hints === before.hints
  );
}

/**
 * Tries the codes on the page in order, until the page accepts one. Calls
 * `onRejected` for each code that was submitted and that the page refused.
 */
export async function tryCodes(
  tabId: number,
  codes: string[],
  signal: AbortSignal,
  onRejected?: (code: string) => Promise<void>,
): Promise<TryResult> {
  const rejected: string[] = [];
  let report: FillReport | undefined;
  for (const code of new Set(codes)) {
    if (signal.aborted) break;
    report = await fillCode(tabId, code);
    if (!report.filled) continue;

    await wait(SUBMIT_WAIT_MS, signal);
    if (signal.aborted) break;
    if (!(await isStillAsking(tabId, code, report))) {
      return { accepted: code, rejected, report };
    }
    rejected.push(code);
    // A button that wasn't clicked means the page may never have checked the
    // code. Without a button, the page submits on its own.
    if (report.clicked || report.button === undefined) await onRejected?.(code);
  }
  return { rejected, report };
}

/**
 * Searches for codes and tries them on the page, again and again until one is
 * accepted, the time is up or the signal is aborted. Then archives the email
 * with the accepted code. Never rejects: errors are part of the progress.
 */
export async function runPipeline(
  page: OpenPage,
  signal: AbortSignal,
  onUpdate: (progress: Progress) => void,
): Promise<void> {
  const site = getSiteName(page.url);
  let progress: Progress = { domain: site, codes: [] };
  function update(changes: Partial<Progress>): void {
    if (signal.aborted) return;
    progress = { ...progress, ...changes };
    onUpdate(progress);
  }

  const known = new Map<string, GmailMessage>();
  const rejected = new Set<string>();
  let deadline: number | undefined;
  try {
    update({ status: "Searching emails…" });
    const skipped = await readSkipped(site);
    while (true) {
      const startedAt = Date.now();
      // Read every time, since the boxes may appear after the click.
      const n = await readCodeLength(page.tabId);
      const queue = await findCodes(page.url, n, known);
      const codes = queue.map(({ code }) => code);
      if (signal.aborted) return;
      // Set after the first search, so signing in doesn't use up the time.
      deadline ??= Date.now() + POLL_DURATION_MS;
      update({ codes });

      const untried = queue.filter(
        ({ emailId, code }) => !skipped.has(emailId) && !rejected.has(code),
      );
      function emailsWith(code: string): string[] {
        return untried
          .filter((queued) => queued.code === code)
          .map(({ emailId }) => emailId);
      }
      if (untried.length > 0) {
        update({ status: "Trying codes…" });
        const result = await tryCodes(
          page.tabId,
          untried.map(({ code }) => code),
          signal,
          (code) => remember(emailsWith(code), site),
        );
        update({ report: result.report });
        if (result.accepted) {
          update({ status: `Accepted: ${result.accepted}` });
          const sources = emailsWith(result.accepted);
          await remember(sources);
          if (signal.aborted) return;
          try {
            // If several emails have this code, the first is the one that was tried.
            await archiveEmail(sources[0]);
          } catch (cause) {
            // Caught here, since the code was accepted all the same.
            update({
              error: `Could not archive the email: ${getErrorText(cause)}`,
            });
          }
          return;
        }
        result.rejected.forEach((code) => rejected.add(code));
      }

      const next = Math.max(Date.now(), startedAt + POLL_INTERVAL_MS);
      if (next > deadline) break;
      update({
        status:
          codes.length > 0
            ? "No code has worked yet. Still checking…"
            : "No code yet. Still checking…",
      });
      await wait(next - Date.now(), signal);
      if (signal.aborted) return;
    }
    update({
      status:
        progress.codes.length > 0
          ? "None of the codes worked."
          : "No code in the last 10 minutes.",
    });
  } catch (cause) {
    update({
      status: undefined,
      error: getErrorText(cause),
    });
  }
}
