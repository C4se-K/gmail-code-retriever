# Decision log

## D-001
- Decision: The extension is written in TSX.
- I said: "build an empty placeholder chrome extension in tsx."
- Intent: Have a typed, component-based base for the popup UI (inferred).
- Context: First build step, before any code existed.
- Why: not stated.
- Rejected: not stated.

## D-002
- Decision: The first step is only an empty extension with placeholder text that loads in Chrome developer mode.
- I said: "build nothing else."
- Intent: Confirm the extension builds and loads before adding features (inferred).
- Context: First build step, before any code existed.
- Why: Keep the work inside the scope defined in the prompt (inferred).
- Rejected: Starting on any part of the pipeline in this step.

## D-003
- Decision: Use React for the popup and Vite to build it.
- I said: Approved the plan that proposed this.
- Intent: Get TSX running in Chrome with little setup (inferred).
- Context: Plan for the placeholder extension.
- Why: not stated.
- Rejected: No alternatives were discussed.

## D-004
- Decision: Put the Google OAuth client ID in the extension manifest.
- I said: "put this client id into the manifest"
- Intent: Prepare for Gmail access, which comes later in the project.
- Context: `public/manifest.json`, after the placeholder extension was built.
- Why: "you will be accessing gmail later in the project."
- Rejected: not stated.

## D-005
- Decision: Request the `gmail.modify` scope.
- I said: Picked "gmail.modify" from the options offered.
- Intent: Let the extension both read and archive emails (inferred).
- Context: The `oauth2` block in `public/manifest.json`, which needs a scopes list.
- Why: The pipeline ends with archiving, which read-only access can't do (inferred).
- Rejected: `gmail.readonly`, because it can't archive (inferred). An empty list for now; reason not stated.

## D-006
- Decision: One function takes a timespan in seconds and returns the full content of every email newer than current time - timespan - offset.
- I said: "write a function that takes an argument as a value in seconds." and "retrieve the full contnet of each gmail."
- Intent: Give the pipeline the recent emails to search for a code (inferred).
- Context: Pipeline step 3, `src/gmail.ts`.
- Why: The code can only be found and checked with the whole email available (inferred).
- Rejected: not stated.

## D-007
- Decision: The offset is a constant 10 seconds, kept in a config file.
- I said: "write that 10 seconds offset into a config file."
- Intent: Allow for time variation.
- Context: `src/config.ts`, used by the fetch function.
- Why: "the offset represents time variation". In a config file so it is easy to change (inferred).
- Rejected: not stated.

## D-008
- Decision: Add the minimum sign-in now: the `identity` permission, Chrome's built-in sign-in call and `@types/chrome`.
- I said: Picked "Yes, add the minimum" from the options offered.
- Intent: Test the function on the real mailbox (inferred).
- Context: The fetch function needs a Google access token.
- Why: The function can't be tested on real mail without sign-in (inferred).
- Rejected: Passing in a token by hand; reason not stated.

## D-009
- Decision: The 1-day test runs when the popup opens and shows the number of emails there.
- I said: Picked "In the popup" from the options offered. "you are done when you can test this, by calling it to get all the gmails that are less than 1 day, and print that number out."
- Intent: See that the function works.
- Context: `src/popup.tsx`, temporary until the real popup is built.
- Why: not stated.
- Rejected: Printing to the popup's console; reason not stated.

## D-010
- Decision: Fetch all received mail including spam, without sent mail, drafts or trash.
- I said: Picked "All received, plus spam" from the options offered.
- Intent: Not miss a code that went to spam (inferred).
- Context: The Gmail search used by the fetch function.
- Why: Verification codes sometimes land in spam (inferred).
- Rejected: Inbox only, because it misses codes in spam (inferred). Literally everything; reason not stated.

## D-011
- Decision: Support Brave by signing in through Google's web page (`launchWebAuthFlow`) with a "Web application" client. Reverses D-004: the client ID moves from the manifest to `src/config.ts`. Also replaces the built-in sign-in call approved in D-008.
- I said: Picked "Support my browser" from the options offered, then supplied the new client ID.
- You had: Built sign-in on `getAuthToken`, which failed in Brave with Google's "Error 400: invalid_request".
- Intent: Use the extension in Brave.
- Context: First run of the 1-day email test.
- Why: Brave is the browser the extension is loaded in (inferred).
- Rejected: Using Google Chrome instead, which was the recommended option; reason not stated.

## D-012
- Decision: The emails the fetch function returns are kept as a list for the next step.
- I said: "make it so that the function that gets the emails from gmail populates a list for the next step."
- Intent: Give the code-finding step the emails to work on (inferred).
- Context: Connecting pipeline step 3 to step 4. The popup only used the number of emails and dropped the rest.
- Why: not stated.
- Rejected: not stated.

## D-013
- Decision: A function `check` takes `emails`, `n` (the expected code length) and `domain` (the URL the popup was invoked on). For now it has no real content and only displays the number of emails, `n` and `domain`, tested with a fake `n` and domain.
- I said: "for now, leave the content of function empty." and "use a fake domain and n to pass it."
- Intent: Confirm the inputs reach the function before writing the matching (inferred).
- Context: Pipeline steps 4 and 5, `src/check.ts`, called from `src/popup.tsx`.
- Why: not stated.
- Rejected: not stated.
