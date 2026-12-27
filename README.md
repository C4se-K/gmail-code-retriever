# Gmail Code Retriever

A browser extension that finds the verification code in your Gmail and fills it into the page you're on. No switching tabs, no refreshing your inbox.

## How it works

Request a code on a site, then click the extension. It:

1. checks Gmail every 1 to 2 seconds, for up to 40 seconds
2. finds the code and checks that the sender belongs to the site
3. fills it in and clicks verify
4. archives that one email once the site accepts the code

The popup shows the code with a **Copy** button as a fallback, and a switch turns the extension off.

**Design highlights**
- Runs in the background service worker, so it keeps working after the popup closes.
- Matches senders by registrable domain via the Public Suffix List (`mail.github.com` matches `login.github.com`), plus a hand-kept list of sister companies (`google.com` sends for `youtube.com`).
- Tries the newest confirmed code first. Codes from unknown senders are only a fallback.
- Re-checks slow sites instead of judging a code after a single look.

## Privacy

No backend. The sign-in token lives in memory only, codes are never logged or stored, and exactly one email is archived per code. Nothing is deleted.

## Install

Works in Chrome, Brave and other Chromium browsers on a computer.

1. Download `gmail-code-retriever-<version>.zip` from this repository's Releases page.
2. Unzip it into a folder that you will keep. The browser loads the extension from there, so it stops working if you move or delete the folder.
3. Open `chrome://extensions` (in Brave: `brave://extensions`) and turn on **Developer mode**.
4. Click **Load unpacked** and choose the folder with `manifest.json` in it.
5. On the welcome page that opens, click **Connect Gmail** and sign in.

**Google will warn you** that it hasn't verified this app. That is expected, since this project hasn't been through Google's review. To go on, choose **Advanced**, then the link to continue, and allow access to Gmail. Google limits apps without that review to 100 users in total, so at some point new people may not be able to sign in.

**Update:** replace the contents of the folder with the new zip, then click the reload button on the extension in `chrome://extensions`.

**Remove:** remove the extension in `chrome://extensions` and delete the folder. To take away its access to Gmail as well, use Google's [third-party connections](https://myaccount.google.com/connections) page.

## Build it yourself

You need [Node.js](https://nodejs.org). Run `npm install` and `npm run build`, then load `dist/` as an unpacked extension. `npm run package` runs the tests, builds, and creates the zip in `release/`.

The `key` in `public/manifest.json` gives every copy the same extension ID, and Google only accepts sign-ins from that ID.

To use your own Google client instead:

1. In Google Cloud: enable the Gmail API, add yourself as a test user, add the `gmail.modify` scope, and create a **Web application** client with redirect URI `https://<extension-id>.chromiumapp.org/`.
2. Put the client ID in `src/config.ts`.

## Testing

`npm test` runs the unit tests. Known limitations are written as expected-to-fail tests. `npm run demo` serves a test page with different code-field layouts, and [`docs/TESTING.md`](docs/TESTING.md) lists the manual checks.

## Limitations

- Gmail only, and English emails only.
- Misses codes with letters (`G-123456`) or spaces (`123 456`).
- Can't read the expected code length from a single input field.
- Fills in a code from an unknown sender if none comes from the site itself, so only use it on sites you trust.

## How it was built

Built step by step with an AI coding agent under my direction. Every design decision is recorded in [`docs/DECISIONS.md`](docs/DECISIONS.md).

**Stack:** TypeScript · React · Vite · Manifest V3 · Gmail API · tldts · Vitest