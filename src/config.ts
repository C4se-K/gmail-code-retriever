/** Extra seconds to look back, to allow for time variation. */
export const TIME_OFFSET_SECONDS = 10;

/** How far back to look for emails with a code. */
export const SCAN_RANGE_SECONDS = 10 * 60;

/** How often to look for new emails at first, while no code has worked. */
export const FAST_POLL_INTERVAL_MS = 1000;

/** How long to look that often, counted from the end of the first search. */
export const FAST_POLL_DURATION_MS = 20_000;

/** How often to look for new emails after that. */
export const POLL_INTERVAL_MS = 2000;

/** How long to keep looking in total, counted from the end of the first search. */
export const POLL_DURATION_MS = 40_000;

/**
 * How long a site gets to respond to a code before the next one is tried. Also
 * the time between later looks at the page, in case the site was just slow.
 */
export const SUBMIT_WAIT_MS = 2000;

/**
 * Whether to try the older codes when the first one doesn't work. Off, since
 * sites usually cancel old codes, and one could be typed over the right code.
 */
export const TRY_OLDER_CODES: boolean = false;

/** Google "Web application" OAuth client. Not a secret. */
export const GOOGLE_CLIENT_ID =
  "570334962048-fnv52gkt0pkjjhjmd2b2k4lkh23qqt5f.apps.googleusercontent.com";

/** Read and archive emails. */
export const GMAIL_SCOPE = "https://www.googleapis.com/auth/gmail.modify";
