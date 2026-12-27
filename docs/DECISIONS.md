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

## D-014
- Decision: Sample emails keep only From, Subject, Date and the plain-text body (HTML only if there is no plain text). The sender's domain and the code stay unchanged. My email address, name and all links are replaced with placeholders.
- I said: "clean up the sample emails in tests/fixtures/emails/." and "do not change the verification code."
- Intent: Have realistic samples without personal data in the repo (inferred).
- Context: Preparing the sample emails in `tests/fixtures/emails/`, before any tests exist.
- Why: The matching step will need the sender's domain and the code to be real (inferred).
- Rejected: not stated.

## D-015
- Decision: Sample emails also keep MIME-Version, Content-Type and Content-Transfer-Encoding when the body can't be read correctly without them.
- I said: Picked "Keep where needed" from the options offered.
- Intent: Keep the samples readable as valid emails (inferred).
- Context: Two of the three samples have encoded bodies, and one of those is HTML only.
- Why: Without them a parser reads the HTML as plain text and may garble special characters (inferred).
- Rejected: Strictly three headers; reason not stated.

## D-016
- Decision: My username in a sample email counts as my name and is replaced with Test User.
- I said: Picked "Replace with Test User" from the options offered.
- Intent: Keep anything that identifies me out of the samples (inferred).
- Context: The greeting in `test_email_1.eml`.
- Why: The username identifies me (inferred).
- Rejected: Keeping the username; reason not stated.

## D-017
- Decision: Sample emails must represent what the fetcher receives, so they are real Gmail API responses with the personal data replaced. Reverses D-014 on the format, the removed headers and the removed HTML, and reverses D-015.
- I said: "they need to be good representations of what the fetcher actually recieves." Then picked "Real Gmail responses" from the options offered.
- You had: Reduced the samples to `.eml` files with a few headers and one body part.
- Intent: Have samples that show what the checker will see.
- Context: Reviewing the cleaned files in `tests/fixtures/emails/`.
- Why: Samples that are simpler than real mail would hide problems in the matching (inferred).
- Rejected: Converting the original `.eml` files, because the snippet, labels and ids would be approximations (inferred).

## D-018
- Decision: Links in sample emails keep their domain and length, with the letters and digits in them scrambled. Reverses D-014 on links.
- I said: Picked "Keep shape, scramble IDs" from the options offered.
- You had: Replaced every link with `https://example.com`.
- Intent: Keep code-like numbers inside links, as in real mail (inferred).
- Context: The Nike sample, where many 4 to 8 digit numbers sit inside links.
- Why: The checker has to cope with those numbers (inferred).
- Rejected: Keeping `https://example.com`, because it makes the samples easier than real mail (inferred).

## D-019
- Decision: Restore the original sample emails in full. Reverses D-014 and D-016, and puts the replacement samples from D-017 and D-018 on hold.
- I said: "why are the emails still broken. you reduced them and failed to restore them."
- You had: Left the reduced files in place and asked me to export the emails from Gmail by hand.
- Intent: Have the complete emails back as samples.
- Context: `tests/fixtures/emails/`, after the cleanup had removed most headers and the HTML parts.
- Why: The samples have to represent what the fetcher receives, and the reduced ones didn't (inferred).
- Rejected: Exporting the emails by hand first; reason not stated.

## D-020
- Decision: Sensitive values in the sample emails (names, addresses, IP addresses, ids, signatures, tracking links) are replaced in place with random ones, and nothing is removed. Reinstates D-016 and D-018, which D-019 had reversed or put on hold.
- I said: "all specifying infomration that can locate names, ip, senstiive infomration are filtered out or replaced with something random."
- You had: Restored the original emails without filtering anything.
- Intent: Have samples that are complete and realistic but contain nothing that identifies me.
- Context: `tests/fixtures/emails/`, after the originals were restored.
- Why: The samples will be kept in the repo (inferred).
- Rejected: not stated.

## D-021
- Decision: The sender domain, code length and expected code of each sample email are saved in a file next to the emails, with no script to print them.
- I said: "that is enough. just save it to the same directory as the emails thesmelves for future reference."
- Intent: Look the expected values up later.
- Context: `tests/fixtures/emails/expected.json`, after the values were printed once.
- Why: "for future reference".
- Rejected: A repeatable command that prints them; printing them once was enough.

## D-022
- Decision: `check` goes through every received email, keeps the sender's email and domain for later use, and tries to find a code in it. The sender and the found code are displayed.
- I said: "make the checker be able to iterate over all of the received emails and check for their values."
- Intent: Get from a list of emails to a found code (inferred).
- Context: Pipeline steps 4 and 5, `src/check.ts`, after the sample emails were confirmed to contain readable codes.
- Why: not stated.
- Rejected: not stated.

## D-023
- Decision: The check of the sender against the input domain and the check of the code's length against `n` are stubs that always pass for now.
- I said: "for now, do nothing, and let the check succeed automatically." and "let it pass for now."
- Intent: Put the checks in place before writing their logic (inferred).
- Context: `src/check.ts`, same step as D-022.
- Why: not stated.
- Rejected: not stated.

## D-024
- Decision: The popup scans the last 3 days of email instead of 1. Replaces the 1-day timespan from D-009.
- I said: "change the scan range to 3 days."
- Intent: Try the checker on more emails (inferred).
- Context: `src/popup.tsx`, testing the code search on the real mailbox.
- Why: not stated.
- Rejected: not stated.

## D-025
- Decision: Build a static demo page in its own directory that generates codes and accepts them. It has toggles for single-digit boxes or one box, hints or no hints, and submitting on its own or with a verify button.
- I said: "i need a demo webpage that generates codes and accepts codes." and "i need a static webpage built in its own directory."
- Intent: "start testing and building the rest of the pipeline for this project."
- Context: Before pipeline step 6, the autofill. New `demo/` folder.
- Why: Real sites build their code fields differently, and the autofill has to cope with each kind (inferred).
- Rejected: A page that also sends the codes by email, which my first version of the prompt asked for; reason not stated.

## D-026
- Decision: For testing, I paste the code into the extension by hand and click OK, and the extension then fills the page.
- I said: "i take that code, and paste it into the extension manually. then click a button that says ok on the extension."
- Intent: Test the autofill separately from the email steps (inferred).
- Context: Pipeline step 6, `src/popup.tsx` and `src/fill.ts`.
- Why: not stated.
- Rejected: not stated.

## D-027
- Decision: The extension fills the code and clicks verify by default. It also reports what it saw: split or single input, verify button or none, and so on.
- I said: "the extension should report the type of input. so whether it sees a split input or a single input, whether it sees a verrify button or none, etc." and "by default, it should fill and verify."
- Intent: See whether the extension recognised the page correctly (inferred).
- Context: Pipeline step 6. The report is my addition to the options offered.
- Why: not stated.
- Rejected: Filling only and leaving verify to me; reason not stated.

## D-028
- Decision: The demo page's hints toggle covers both the visible hints (label, placeholder) and the hidden ones in the HTML (such as `autocomplete="one-time-code"`).
- I said: Picked "Visible and hidden" from the options offered.
- Intent: Test whether the extension can recognise the field by its shape alone (inferred).
- Context: `demo/`, the hints toggle.
- Why: not stated.
- Rejected: Toggling only the visible hints, or only the hidden ones; reasons not stated.

## D-029
- Decision: The popup stops scanning Gmail while the autofill is tested with a pasted code. The Gmail and check code stays in the project. Pauses the test from D-009 and D-024.
- I said: Picked "Pause the scan" from the options offered.
- Intent: Keep sign-in and scanning out of the way of this test (inferred).
- Context: `src/popup.tsx`.
- Why: not stated.
- Rejected: Keeping the scan below the paste box; reason not stated.

## D-030
- Decision: Lock in what is built so far with automated tests, run with one command. App code isn't changed to make a test pass. A bug that a test reveals is reported and left.
- I said: "build tests only. do not change app code to make a test pass. if a test reveals a bug, report it and leave it."
- Intent: "every later change can be checked in one command instead of by hand."
- Context: After the check, the Gmail fetch, the sign-in and the page fill were built and tested once by hand. New `tests/unit/`.
- Why: Keep fixes a separate, deliberate step (inferred).
- Rejected: Fixing bugs as the tests find them; reason not stated.

## D-031
- Decision: Use Vitest, with plain Vitest mocks for the Chrome APIs. No Chrome-mocking library without asking.
- I said: "use vitest, since the project already builds with vite." and "use plain vitest mocks for the chrome apis."
- Intent: Keep the test setup small (inferred).
- Context: Setting up the tests.
- Why: The project already builds with Vite.
- Rejected: A Chrome-mocking library; reason not stated.

## D-032
- Decision: Tests run on a fresh clone. Tests that need the real sample emails skip with a clear message when the samples are missing. Made-up emails without personal data are committed in `tests/fixtures/synthetic/` and always run.
- I said: "tests must run on a fresh clone."
- Intent: Have useful tests without committing real email (inferred).
- Context: The real samples in `tests/fixtures/emails/` are gitignored.
- Why: "no real email content or personal data in any committed file."
- Rejected: Failing when the samples are missing.

## D-033
- Decision: The known limitations of the code search are written as tests marked expected-to-fail: codes with letters, split codes, emails that never say "code", non-English emails, and "zip code 94107" taken as a code.
- I said: "so they document the gaps without breaking the run"
- Intent: Document the gaps without breaking the run.
- Context: `tests/unit/check.test.ts`.
- Why: They are known gaps, not new bugs (inferred).
- Rejected: not stated.

## D-034
- Decision: Checks that only I can do in Brave are kept as a checklist in `docs/TESTING.md`, each with an empty result column.
- I said: "for the checks only i can do in brave"
- Intent: Keep track of what the automated tests can't cover (inferred).
- Context: Same step as D-030.
- Why: They need my browser, my mailbox or a real site (inferred).
- Rejected: not stated.

## D-035
- Decision: No CI, Playwright or coverage tools for now.
- I said: "don't add ci, playwright or coverage tools. i'll decide on those later."
- Intent: Keep this step to the tests themselves (inferred).
- Context: Same step as D-030.
- Why: not stated.
- Rejected: Adding them now.

## D-036
- Decision: The missing clear error for a blank client ID stays unfixed for now, as an expected-to-fail test marked as a bug.
- I said: Approved the plan that proposed this.
- Intent: Keep `npm test` green while the bug stays visible (inferred).
- Context: `src/background.ts` has no check for a blank client ID. `tests/unit/background.test.ts`.
- Why: Bugs are reported and left, see D-030.
- Rejected: No alternatives were discussed.

## D-037
- Decision: The fetch looks back 10 minutes. Replaces the 3 days from D-024 and ends the pause of the scan from D-029.
- I said: "make the fetch range 10 minutes instead."
- Intent: Connect the fetch and check functions back into the pipeline.
- Context: `src/config.ts` and `src/pipeline.ts`, after the autofill was tested with pasted codes.
- Why: Only recent emails can hold the code that was just requested (inferred).
- Rejected: not stated.

## D-038
- Decision: An email is skipped unless its sender address exactly matches the input email. Replaces the sender stub from D-023, which was going to compare the domain.
- I said: "if the sender email does not exactly match the input email, it will pass over the email."
- Intent: Only read codes from the expected sender (inferred).
- Context: `src/check.ts`, the sender check.
- Why: not stated.
- Rejected: not stated.

## D-039
- Decision: Every code found in a matching email goes into a list. The newest is used first, and the older ones only if it fails.
- I said: "the newest email is to be read first, and if it fails, resort to the older emails."
- Intent: Still get verified when the newest code is not the right one (inferred).
- Context: `src/check.ts` builds the list, `src/pipeline.ts` goes through it.
- Why: The newest email is most likely to hold the valid code (inferred).
- Rejected: not stated.

## D-040
- Decision: The sender's address is typed into the popup, and the scan starts on a button press.
- I said: Picked "Type it in the popup" from the options offered.
- Intent: Supply the input email for the exact match in D-038.
- Context: `src/popup.tsx`.
- Why: not stated.
- Rejected: A fixed test value in the config, and matching the page's domain instead; reasons not stated.

## D-041
- Decision: This step also fills the codes into the page and tries them one by one.
- I said: Picked "Fill and try each code" from the options offered.
- Intent: Have the pipeline work from email to verified page (inferred).
- Context: `src/pipeline.ts`, how far to go with the list from D-039.
- Why: not stated.
- Rejected: Only building and showing the list; reason not stated.

## D-042
- Decision: A code has failed if the page still shows a code field about 2 seconds after submitting.
- I said: Picked "Code field still there" from the options offered.
- Intent: Notice when the site rejects a code (inferred).
- Context: `src/pipeline.ts`. The demo page now removes its fields once a code is accepted, so that it fits this rule.
- Why: Clicking verify says nothing about whether the site accepted the code (inferred).
- Rejected: Counting only a failed fill or click, because a rejected code goes unnoticed (inferred).

## D-043
- Decision: The box for pasting a code by hand stays, below the email scan.
- I said: Picked "Keep it below" from the options offered.
- Intent: Keep a way to test the filling, and a fallback (inferred).
- Context: `src/popup.tsx`.
- Why: not stated.
- Rejected: Removing it; reason not stated.

## D-044
- Decision: The demo page has a box where I type an email address. The extension reads it when it is opened and uses it as the sender to look for. Extends D-040.
- I said: "this email will be read by the extension when its invoked, and be used as the sender email the extension will try to look for."
- Intent: Supply the sender without typing it into the popup every time (inferred).
- Context: `demo/index.html` and `src/sender.ts`, after the pipeline was connected.
- Why: not stated.
- Rejected: not stated.

## D-045
- Decision: The search starts right away when the page supplies an address. Reverses the button press in D-040 for that case.
- I said: Picked "Start right away" from the options offered.
- Intent: Run the whole pipeline with one click on the extension (inferred).
- Context: `src/popup.tsx`.
- Why: Clicking twice felt awkward, as the project overview says (inferred).
- Rejected: Waiting for Find code; reason not stated.

## D-046
- Decision: The sender field in the popup stays and is filled from the page.
- I said: Picked "Keep it, filled from page" from the options offered.
- Intent: Still be able to type a sender on sites without the box (inferred).
- Context: `src/popup.tsx`.
- Why: not stated.
- Rejected: Removing it; reason not stated.

## D-047
- Decision: The sender address is read only from the demo page, never from other sites.
- I said: Approved the plan that proposed this.
- Intent: Keep other sites from choosing whose codes they get (inferred).
- Context: `src/sender.ts`, `DEMO_ORIGIN` in `src/config.ts`.
- Why: A malicious site could name another service as the sender and be handed its code (inferred).
- Rejected: No alternatives were discussed.

## D-048
- Decision: A sender is confirmed if its domain is the page's own domain, a subdomain of it (or the other way round), or belongs to the same company. Lookalikes such as `notgithub.com` must not match.
- I said: "make sure it does not falsely match something that is wrong, such as notgithub."
- Intent: "given an url that the extension can see, for the webpage its invoked on, it can effectively find the email that is associated to the domain, which sent the code."
- Context: `src/match.ts`, a new function that compares the page's URL with the senders. The plan I approved uses the public suffix list through the `tldts` library, and never confirms public mailboxes such as `@gmail.com`.
- Why: On real sites the sender's exact address isn't known (inferred).
- Rejected: No alternatives were discussed.

## D-049
- Decision: Codes from other senders are kept too, marked as not confirmed. Confirmed codes come first, and each group is newest first.
- I said: "at the end, sort the list so the confirmed ones run first."
- Intent: Still find the code when the connection to the website is unclear.
- Context: `src/match.ts`. I asked whether to use two lists or one with a mark. The plan I approved fills two lists in one pass and returns them joined, with the mark kept.
- Why: Few emails are expected, so every one of them can be scanned for a code.
- Rejected: One list that is sorted at the end, because joining two lists needs no second sort.

## D-050
- Decision: Which domains belong to the same company is a short list kept by hand in the repo.
- I said: Picked "Small list by hand" from the options offered.
- Intent: Confirm codes sent by a parent company, such as Google for YouTube.
- Context: `src/companies.ts`.
- Why: not stated.
- Rejected: DuckDuckGo's list (10 MB, no commercial use) and Apple's list (no entry for Google or Microsoft); reasons inferred from the options.

## D-051
- Decision: The new function is not connected to the pipeline or the popup yet.
- I said: "for now, do not hook anything up to this."
- Intent: Build and test the matching on its own first (inferred).
- Context: `src/match.ts`.
- Why: not stated.
- Rejected: not stated.

## D-052
- Decision: Unconfirmed codes are autofilled too, after the confirmed ones. The new matching stays unconnected for now, so this applies once it is hooked up.
- I said: "unconfirmed codes should still be autofilled" and "if there are only unlikely, there is a good chance that it is the correct one."
- You had: Suggested only showing unconfirmed codes for copying, because a fake site could trigger a login elsewhere and be handed that code.
- Intent: Still get verified when no sender matches the website (inferred).
- Context: `src/match.ts`, how the queue from D-049 is used later. I picked "Only log the decision" over connecting it now.
- Why: The more likely codes are tried first, so if only unlikely ones are left, one of them is probably right.
- Rejected: Only showing unconfirmed codes for copying, because the code is probably the right one even without a match (inferred).

## D-053
- Decision: The domain matching is connected to the pipeline. Ends D-051.
- I said: "now, hook the function, match, up to the main pipeline."
- Intent: Find the code from the page's domain alone (inferred).
- Context: `src/pipeline.ts` now uses `queueCodes` from `src/match.ts` instead of the exact sender match.
- Why: not stated.
- Rejected: not stated.

## D-054
- Decision: There is no manual input. The extension only reads the page's domain, and searches as soon as it is opened. Both sender boxes and the box for pasting a code are removed. Replaces D-038, D-040, D-043, D-044, D-045, D-046 and D-047.
- I said: "update the pipeline so that it no longer has manual input, and instead only reads from the domain." For the paste box, I picked "Remove it too" from the options offered.
- You had: Recommended keeping the paste box as a fallback and for testing the filling.
- Intent: One click on the extension does everything (inferred).
- Context: `src/popup.tsx` and `demo/index.html`.
- Why: not stated.
- Rejected: Keeping the paste box; reason not stated.

## D-055
- Decision: The popup displays the domain it read, in the form used to match the senders, such as `github.com` for `login.github.com`.
- I said: "in the extension, make it display what the read domain was." For the form, I picked "Domain used to match" from the options offered.
- Intent: See why a code did or didn't match (inferred).
- Context: `src/popup.tsx`.
- Why: not stated.
- Rejected: The page's full host, and showing both; reasons not stated.

## D-056
- Decision: The pipeline runs in the background script, so it keeps going whether the popup is open or closed.
- I said: "i want it to instead live in the background so that it doesnt matter whether the extension is open or closed."
- You had: The pipeline ran inside the popup and stopped when it closed.
- Intent: Not lose the work when the popup closes.
- Context: `src/background.ts`, `src/pipeline.ts` and `src/popup.tsx`.
- Why: "when a code fails or the pop up closes, the work stops."
- Rejected: No alternatives were discussed.

## D-057
- Decision: The popup is only a display, plus one on/off switch. When off, opening it starts nothing. Turning it on from off starts one run. Adds one input to the popup after D-054.
- I said: "i want the pop up to be just a display. also, add one switch on the extension too." and "make sure to invoke once when the state is turned on from off."
- Intent: Control whether the extension does anything (inferred).
- Context: `src/popup.tsx` and `src/background.ts`. The plan I approved has the switch on after installing.
- Why: not stated.
- Rejected: not stated.

## D-058
- Decision: When the switch is on, clicking the extension is what starts a run.
- I said: Picked "Clicking the extension" from the options offered.
- Intent: Keep control over when a code is filled in (inferred).
- Context: What "it automatically does everything" from D-057 covers.
- Why: not stated.
- Rejected: Starting on any page with a code field, because it needs access to all websites and could fill a code without being asked (inferred from the options).

## D-059
- Decision: If there is no code yet or none worked, Gmail is checked every 2 seconds for 30 seconds. Both values are in the config.
- I said: "keep checking for 30 seconds. with a check every 2 second interval. also, make sure these two values are saved in the config."
- You had: Suggested growing pauses of 1, 2, 4, 8 and 15 seconds. The project overview also mentions an exponential backoff.
- Intent: Still find a code that arrives after the click (inferred).
- Context: `src/pipeline.ts`, `POLL_INTERVAL_MS` and `POLL_DURATION_MS` in `src/config.ts`.
- Why: not stated.
- Rejected: Growing pauses, a limit of 10 or 60 seconds, and stopping after one search; reasons not stated.

## D-060
- Decision: The check of the code's length is real: a code whose length isn't `n` is skipped. Replaces the length stub from D-023.
- I said: "simply complete that function by just checking whether the code len == n. if it fails, skip that code."
- Intent: Not try numbers that can't be the code (inferred).
- Context: `codeMatchesLength` in `src/check.ts`. The fake `n` of 6 in `src/pipeline.ts` is replaced by the number of boxes on the page.
- Why: not stated.
- Rejected: No alternatives were discussed.

## D-061
- Decision: The length check only runs for split inputs. For a single input it doesn't run, and codes of any length are tried.
- I said: "then im fine with just not running that funciton for the case of single inputs."
- You had: Planned to find `n` for single inputs from the text by the field, `pattern`, the placeholder and `maxlength`, which I had picked first.
- Intent: Leave out work that rarely changes the result (inferred).
- Context: How to find `n`, after I asked how likely it is to really matter.
- Why: It rarely matters, and a wrong `n` would skip the right code (inferred).
- Rejected: Finding `n` from the four clues, for the reason above. Assuming 6 when `n` is unknown, because it would skip codes of other lengths (inferred).

## D-062
- Decision: After the page accepts a code, archive the one email that supplied it, found by the ID it had when it was retrieved. Archived means that it is in neither the inbox nor spam.
- I said: "the extension should only archive one email. not more, not less."
- Intent: Clear the used code email out of the mailbox without touching any other (inferred).
- Context: Pipeline step 7, `src/gmail.ts` and `src/pipeline.ts`. The plan I approved archives the single message, not its conversation, and doesn't retry if archiving fails.
- Why: not stated.
- Rejected: No alternatives were discussed.

## D-063
- Decision: Reading the emails again to confirm the archiving is only for testing. The extension itself trusts Gmail's answer.
- I said: Picked "Only for testing" from the options offered.
- You had: Recommended that the extension reads the email again after every archive and shows the result.
- Intent: Keep the extension's own work small (inferred).
- Context: How to tell that the archiving from D-062 succeeded.
- Why: not stated.
- Rejected: The extension reading the email again after every archive; reason not stated.

## D-064
- Decision: A blank client ID gives a clear error before sign-in starts. Nothing else changes, so the client ID stays committed in `src/config.ts`. Reverses D-036.
- I said: Asked "the problem is whether this is safe?" about the committed ID, then picked "Blank check only" from the options offered.
- Intent: Tell someone setting up the project what is wrong, instead of showing Chrome's generic sign-in failure (inferred).
- Context: `getToken` in `src/auth.ts`.
- Why: The committed ID is public by design and not a secret, so there is no need to move it (inferred).
- Rejected: Adding setup steps to the README, and leaving the error as it is; reasons not stated.

## D-065
- Decision: How other people set up and use the extension is left until it is ready to ship.
- I said: "so ill just deal with this when i am ready to ship."
- Intent: Finish the extension first (inferred).
- Context: After I asked whether others would use my Google client or have to set up their own.
- Why: Nobody else needs to use it yet (inferred).
- Rejected: Doing one of these now: setup steps in the README, sharing my client with test users, or publishing to the Chrome Web Store.

## D-066
- Decision: The demo page gets a button that copies the generated code.
- I said: "add a copy button for the code that gets generated by the webpage. when testing."
- Intent: Get the code into the test email faster (inferred).
- Context: `demo/index.html` and `demo/demo.js`.
- Why: Selecting and copying the code by hand for every test is tedious (inferred).
- Rejected: No alternatives were discussed.

## D-067
- Decision: A code that was already accepted, or already rejected on the same site, is not tried again on later clicks. Older codes that were never tried stay a fallback, as in D-039.
- I said: "wait, who said to try the wrong codes from the previous attempts?", then picked "Never retry dead codes" from the options offered.
- You had: Remembered rejected codes only within one run, so the next click tried them again. Accepted codes came back too, since the search includes archived emails.
- Intent: Make the extension faster (inferred).
- Context: `src/pipeline.ts`, while looking into why the extension feels slow. The plan I approved remembers the emails, not the codes, until the browser closes, and still lists skipped codes in the popup.
- Why: Each wrong code costs about 2 seconds and will almost certainly fail again (inferred).
- Rejected: Checking Gmail between codes, looking back 2 minutes instead of 10, and keeping it as it was; reasons not stated.

## D-068
- Decision: The next step is to widen the code search, so it also recognises OTP, passcode, PIN, one-time password and "Use 123456 as your code", and doesn't take a year for a code.
- I said: Picked "Widen code search" from the options offered, then approved the plan.
- Intent: Find the code in commonly worded emails (inferred).
- Context: `src/check.ts`, after an evaluation of the build in which 10 of 11 made-up sentences gave the wrong result. The plan I approved leaves the known limitations from D-033 as they are.
- Why: No later step can work if the code isn't found (inferred).
- Rejected: Doing one of these first: finding out why late emails are missed, or making runs cope with slow sites and failed Gmail requests; reasons not stated.

## D-069
- Decision: After the first check, the page is checked again every 2 seconds for as long as the run lasts. If the code field is gone by then, the last code that was filled in counts as accepted and its email is archived. Reverses the part of D-042 that made the single check after 2 seconds final.
- I said: "yes, keep checking the page every two seconds."
- You had: Looked at the page once, 2 seconds after submitting, and counted the code as rejected if the field was still there.
- Intent: Get the email archived on sites that take longer to respond (inferred).
- Context: `src/pipeline.ts`. On Nike the code was accepted, but the popup said that no code had worked, and the email wasn't archived.
- Why: One check is too early for a slow site (inferred).
- Rejected: Waiting longer than 2 seconds before the single check, because it slows down every wrong code (inferred).

## D-070
- Decision: Gmail is checked every second for the first 20 seconds, then every 2 seconds until the 40 second mark. Then the run ends. Reverses D-059.
- I said: "for the first 20 seconds, the check happens every one second. and after that, every 2 secconds until the 40 second mark. then quits."
- Intent: Find the code sooner, and also catch emails that arrive later (inferred).
- Context: `src/pipeline.ts` and the timing values in `src/config.ts`. The plan I approved counts the time from the end of the first search, as before.
- Why: not stated.
- Rejected: Every 2 seconds for 30 seconds, from D-059; reason not stated.

## D-071
- Decision: Trying older codes is turned off for now, but the code for it stays. Only the first code in the list is tried, until a newer one takes its place. Reverses the fallback part of D-039.
- I said: "do you have to check past codes? im not sure it has merit", then "for now, stop the part that checks old codes. just turn it off. dont delete it."
- You had: Tried the older codes one by one when the newest hadn't worked after 2 seconds.
- Intent: Only try the code that was just requested (inferred).
- Context: `TRY_OLDER_CODES` in `src/config.ts`, used in `src/pipeline.ts`, after testing on Nike.
- Why: Older codes rarely work, and on a slow site they can be typed over the right one (inferred).
- Rejected: Deleting the fallback, because it is only turned off for now. Still trying the newest code from each other sender when none matches the site; reason not stated.

## D-072
- Decision: The popup no longer shows the readouts: the field report, the domain, the status line and the list of codes. Their code is kept in the project, but not in the build. Reverses D-055, and the part of D-027 about showing the report.
- I said: "remove the readouts of the stats of the type of the content. dont delete or save the code somewhere for later, but make sure it doesnt appear in the current build." For the domain and status line, I picked "Hide all of them" from the options offered.
- Intent: Touch up how the popup looks, now that v1 is functional.
- Context: `src/popup.tsx`. The readouts move to `src/readout.tsx`.
- Why: They were for checking the work during development (inferred).
- Rejected: Keeping the domain, and hiding only the field report; reasons not stated.

## D-073
- Decision: While the extension is working, the popup shows a slowly spinning ring with an empty center, cut out from 0 to 60 degrees.
- I said: "create an animation of a spinning circle with an empty center." and "the spin speed should be slow."
- Intent: Show that the extension is working (inferred).
- Context: `src/popup.tsx` and `src/popup.css`. The plan I approved has one turn every 2.5 seconds.
- Why: The gap is there "so movement can be percieved."
- Rejected: No alternatives were discussed.

## D-074
- Decision: If no code is found after 40 seconds, the spinner is replaced by a yellow triangle and "Failed to find code".
- I said: "when a code is not found after 40 seconds, replace the spinner with a text that says failed to find code, with a yellow triangle."
- Intent: Make it clear that the search is over (inferred).
- Context: `src/popup.tsx`. The plan I approved uses the 40 seconds from D-070, counted from the end of the first search.
- Why: not stated.
- Rejected: No alternatives were discussed.

## D-075
- Decision: A code that was found stays visible and can be copied, even if the site hasn't accepted it when the run ends.
- I said: Picked "Show code and copy button" from the options offered.
- Intent: Still be able to enter the code by hand (inferred).
- Context: What counts as a failure for D-074.
- Why: A code was found, so "Failed to find code" would be wrong (inferred).
- Rejected: Showing the failure message unless the site accepted the code; reason not stated.

## D-076
- Decision: The code replaces the spinner as soon as it is found, not once the site has accepted it.
- I said: Picked "As soon as it is found" from the options offered.
- Intent: Be able to copy the code right away (inferred).
- Context: `src/pipeline.ts` and `src/popup.tsx`.
- Why: not stated.
- Rejected: Waiting until the site accepts it; reason not stated.

## D-077
- Decision: A run that stops for another reason shows the same yellow triangle, with the actual reason as its text.
- I said: Picked "Triangle with the reason" from the options offered.
- Intent: Know what went wrong, such as a failed sign-in (inferred).
- Context: `src/popup.tsx`.
- Why: not stated.
- Rejected: Always showing "Failed to find code"; reason not stated.

## D-078
- Decision: A button to the right of the code copies it.
- I said: "have a button to the right of it that lets the user copy the code manually."
- Intent: Have a fallback when the autofill fails (inferred).
- Context: `src/popup.tsx`.
- Why: The project overview asks for a copyable code in case something fails (inferred).
- Rejected: No alternatives were discussed.

## D-079
- Decision: The on/off switch is a slider that moves from one end to the other, with an animation when clicked.
- I said: "the on off toggle switch should be a slider that moves from one end to the other, and animates so when clicked."
- Intent: Touch up how the popup looks.
- Context: The switch from D-057, `src/popup.tsx` and `src/popup.css`.
- Why: not stated.
- Rejected: No alternatives were discussed.

## D-080
- Decision: The popup keeps its size and gets a charcoal backdrop. The slider is lime green, with a knob in a slightly lighter gray than the backdrop.
- I said: "keep the current size. i think its good." and "the slider should be lime green with the button being a slightly lighter gray than the background."
- You had: A white popup with a blue slider and a white knob.
- Intent: Touch up how the popup looks.
- Context: `src/popup.css`, after D-072 to D-079 were built.
- Why: not stated.
- Rejected: The white and blue version; reason not stated.

## D-081
- Decision: The code is shown in its own box, in the same gray as the slider's knob, with the numbers in the slider's lime green.
- I said: "when the numbers are displayed, make them appear in a box of their own, a lighter gray box, same as the slider ball."
- Intent: Make the code stand out (inferred).
- Context: `src/popup.css`.
- Why: not stated.
- Rejected: No alternatives were discussed.

## D-082
- Decision: Rounder corners apply to the parts inside the popup: the code box and the Copy button.
- I said: "make the corners more round", then picked "Everything inside" from the options offered.
- Intent: Give the popup a softer look (inferred).
- Context: `src/popup.css`. The browser draws the popup's outer corners, so an extension can't change them.
- Why: not stated.
- Rejected: A rounded charcoal panel inside the popup, because the browser's own background would show in the corners (inferred).

## D-083
- Decision: The lime green is the bright `#A3E635`.
- I said: Picked "Bright lime #A3E635" from the options offered.
- Intent: Keep the numbers easy to read on gray (inferred).
- Context: `src/popup.css`.
- Why: not stated.
- Rejected: Classic lime green `#32CD32`, because it has less contrast on gray (inferred).

## D-084
- Decision: The spinner and the text of the Copy button are lime green too.
- I said: Picked "Both lime green" from the options offered.
- Intent: Have one accent color (inferred).
- Context: `src/popup.css`. Both were blue.
- Why: not stated.
- Rejected: Light gray for the Copy button, or for both; reasons not stated.

## D-085
- Decision: The popup itself gets rounded corners and a moderately thick border, in the same gray as the box around the code. Extends D-082, which rounded only the parts inside.
- I said: "make the corners of the extension itself rounded too. and give it a moderately thick border of the same light gray as the box."
- You had: A charcoal backdrop that filled the popup up to the browser's own edge.
- Intent: Give the whole popup the same rounded look as the parts inside (inferred).
- Context: `src/popup.css`. The plan I approved has a 4px border and fills the corners outside the curve with the same gray, since the browser draws the outermost edge.
- Why: not stated.
- Rejected: No alternatives were discussed.

## D-086
- Decision: The corners outside the popup's rounded border are slightly darker than the charcoal, so the popup looks round. Reverses the part of D-085 that filled them with the border's gray.
- I said: "you give the illusion of the whole thing being round by simply making the edges a slightly darker gray than the charcoal."
- You had: Filled the corners with the same gray as the border, so the outline still looked square.
- Intent: "i want it to look round."
- Context: `src/popup.css`. The plan I approved keeps the border light gray and makes the curve larger, from 16px to 20px.
- Why: The browser draws the popup's real corners, so roundness can only be suggested with color (inferred).
- Rejected: Corners in the border's gray, because the border and the corners blend together (inferred).

## D-087
- Decision: The popup's corners depend on the browser's mode. In dark mode they are slightly darker than the charcoal, as in D-086. In light mode they are slightly lighter than the box around the code.
- I said: "if its dark mode, a slightly darker gray, as is right now. if its light mode, then its a slightly lighter gray than the box around the numbers."
- You had: The same dark corners in both modes.
- Intent: Keep the popup looking round in light mode too (inferred).
- Context: `src/popup.css`. Everything else keeps its colors in both modes.
- Why: Dark corners only blend in when the browser around them is dark (inferred).
- Rejected: No alternatives were discussed.

## D-088
- Decision: The thin line that Brave draws around the popup is left as it is.
- I said: Picked "Leave it" from the options offered, after asking "that thin line, can its color be changed".
- Intent: Get rid of the line around the popup, if possible (inferred).
- Context: Brave draws the line outside the extension's page, in a color from its own palette, so the extension can't recolor it.
- Why: not stated.
- Rejected: Giving the popup's border or its corners the color of the line; reasons not stated.

## D-089
- Decision: The copy button is a lime green icon of two overlapping squares, at the right end of the box around the code, which now takes the full width. On hover, a lime green outline appears around the button. Changes the button from D-078 and the box from D-081.
- I said: "replace the copy text with the copy icon." and "make it so that the copy paste button is inside the code box, which extends to the right side."
- You had: A separate button with the text "Copy" to the right of the box.
- Intent: Touch up how the popup looks (inferred).
- Context: `src/popup.tsx` and `src/popup.css`. The bottom left square is hidden where the squares overlap, with a gap so that they don't touch. A long code must not overlap the button.
- Why: not stated.
- Rejected: No alternatives were discussed.

## D-090
- Decision: After a click, the copy icon turns into a lime green check mark, or a yellow X if copying failed. It stays until a new code appears.
- I said: Picked "Check mark or X" from the options offered.
- Intent: Still see whether copying worked, without the text (inferred).
- Context: `src/popup.tsx`.
- Why: not stated.
- Rejected: Going back to the squares after 2 seconds, and an icon that never changes; reasons not stated.

## D-091
- Decision: The extension is meant to be usable by anyone, publicly. Ends D-065. The first stage uses my Google client without Google's review, which allows up to 100 people.
- I said: "how do i make this so that its setup is relateively easy for someone who intends to use it.", then picked "Anyone, publicly" from the options offered.
- You had: Recommended friends and testers only, under 100 people.
- Intent: Make the setup easy for someone who wants to use it.
- Context: Before this, only I could sign in. The plan I approved gives every copy the same extension ID, so Google accepts them all.
- Why: not stated.
- Rejected: Staying with friends and testers, and letting developers create their own Google client; reasons not stated.

## D-092
- Decision: People install it from a zip with the finished build first. The Chrome Web Store comes later.
- I said: Picked "Zip first, store later" from the options offered.
- Intent: Get it working for a few people before the store's review (inferred).
- Context: How to share the extension from D-091.
- Why: not stated.
- Rejected: Going to the store right away, and only ever using a zip; reasons not stated.

## D-093
- Decision: A welcome page opens once after installing. It explains what the extension does with Gmail, how to pin it, and has a "Connect Gmail" button.
- I said: Picked "Welcome page" from the options offered.
- Intent: Get the sign-in done before anyone is waiting for a code (inferred).
- Context: `welcome.html`, `src/welcome.tsx` and `src/background.ts`. The popup closes when the sign-in window opens, and nothing explained why.
- Why: not stated.
- Rejected: Explaining it only in the README; reason not stated.

## D-094
- Decision: One command, `npm run package`, tests, builds and creates the zip. I upload it to a GitHub release by hand. D-035 (no CI) stays.
- I said: Picked "One command" from the options offered.
- Intent: Keep releases simple (inferred).
- Context: `scripts/package.mjs`.
- Why: not stated.
- Rejected: Having GitHub build the zip for every version tag; reason not stated.

## D-095
- Decision: The project is under the MIT license. Codes from unknown senders are still filled in, as in D-052.
- I said: "just add the mit lisence."
- You had: Suggested to stop filling in codes from unknown senders before sharing the extension, together with adding the license.
- Intent: Be covered by a standard disclaimer when others use the extension (inferred).
- Context: After I asked whether sharing the extension is safe for me. `LICENSE` uses my GitHub name.
- Why: not stated.
- Rejected: Only showing codes from unknown senders for copying; reason not stated.
