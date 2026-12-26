/** Extra seconds to look back, to allow for time variation. */
export const TIME_OFFSET_SECONDS = 10;

/** How far back to look for emails with a code. */
export const SCAN_RANGE_SECONDS = 10 * 60;

/** How long a site gets to respond to a code before it counts as failed. */
export const SUBMIT_WAIT_MS = 2000;

/** Where `npm run demo` serves the demo page. */
export const DEMO_ORIGIN = "http://localhost:5174";

/** Google "Web application" OAuth client. Not a secret. */
export const GOOGLE_CLIENT_ID =
  "570334962048-fnv52gkt0pkjjhjmd2b2k4lkh23qqt5f.apps.googleusercontent.com";

/** Read and archive emails. */
export const GMAIL_SCOPE = "https://www.googleapis.com/auth/gmail.modify";
