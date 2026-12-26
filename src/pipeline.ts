import { SCAN_RANGE_SECONDS, SUBMIT_WAIT_MS } from "./config";
import { fillCode, findField, type FillReport } from "./fill";
import { fetchRecentEmails } from "./gmail";
import { queueCodes, type QueuedCode } from "./match";

/** Fake value, until the real one is read from the page. */
const TEST_CODE_LENGTH = 6;

export interface TryResult {
  /** Undefined if no code worked. */
  accepted?: string;
  /** What happened on the page with the last code tried. */
  report?: FillReport;
}

/** Recent codes in the order to try them on this page. */
export async function findCodes(pageUrl: string): Promise<QueuedCode[]> {
  const emails = await fetchRecentEmails(SCAN_RANGE_SECONDS);
  return queueCodes(emails, pageUrl, TEST_CODE_LENGTH);
}

/** Whether the page still asks for a code in the field that was just filled. */
async function isStillAsking(
  code: string,
  before: FillReport,
): Promise<boolean> {
  let after: FillReport;
  try {
    after = await findField(code);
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

/** Tries the codes on the page in order, until the page accepts one. */
export async function tryCodes(codes: string[]): Promise<TryResult> {
  let report: FillReport | undefined;
  for (const code of new Set(codes)) {
    report = await fillCode(code);
    if (!report.filled) continue;

    await new Promise((resolve) => setTimeout(resolve, SUBMIT_WAIT_MS));
    if (!(await isStillAsking(code, report))) return { accepted: code, report };
  }
  return { report };
}
