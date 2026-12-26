// TEMPORARY, to find out why a run misses an email that arrives after the
// click. Logs times and counts to the background console, never any codes,
// addresses or subjects. Remove once the cause is known.

let startedAt: number | undefined;
let checks = 0;
let names = new Map<string, string>();
let seenBySearch = new Set<string>();
let seenByList = new Set<string>();
let lastStatus: string | undefined;

function log(text: string): void {
  if (startedAt === undefined) return;
  const seconds = ((Date.now() - startedAt) / 1000).toFixed(1);
  console.log(`[timeline] ${seconds.padStart(5)}s  ${text}`);
}

export function beginTimeline(): void {
  startedAt = Date.now();
  checks = 0;
  names = new Map();
  seenBySearch = new Set();
  seenByList = new Set();
  lastStatus = undefined;
  log("run started");
}

export function isTimelineOn(): boolean {
  return startedAt !== undefined;
}

/** Logs changes only. Long numbers are blanked, since they may be codes. */
export function logStatus(status: string | undefined): void {
  if (status === lastStatus) return;
  lastStatus = status;
  log(`status: ${(status ?? "none").replace(/\d{4,}/g, "######")}`);
}

export function logNote(text: string): void {
  log(text);
}

function nameOf(id: string): string {
  if (!names.has(id)) names.set(id, `new email ${names.size + 1}`);
  return names.get(id)!;
}

/** `listIds` is undefined if that request failed. */
export function logCheck(
  searchIds: string[],
  listIds: string[] | undefined,
): void {
  checks++;
  if (checks === 1) {
    seenBySearch = new Set(searchIds);
    seenByList = new Set([...searchIds, ...(listIds ?? [])]);
    log(`check 1: ${searchIds.length} emails in the time range`);
    return;
  }
  const byList = (listIds ?? []).filter((id) => !seenByList.has(id));
  const bySearch = searchIds.filter((id) => !seenBySearch.has(id));
  byList.forEach((id) => seenByList.add(id));
  bySearch.forEach((id) => seenBySearch.add(id));
  const notes = [
    ...byList.map((id) => `PLAIN LIST first shows ${nameOf(id)}`),
    ...bySearch.map((id) => `SEARCH first shows ${nameOf(id)}`),
    ...(listIds ? [] : ["plain list failed"]),
  ];
  log(`check ${checks}: ${notes.join(", ") || "nothing new"}`);
}

export function logReceived(id: string, internalDate: string): void {
  if (startedAt === undefined || !names.has(id)) return;
  const seconds = ((Number(internalDate) - startedAt) / 1000).toFixed(1);
  log(`${nameOf(id)} was received by Gmail at ${seconds}s`);
}
