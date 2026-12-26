# Manual checks

Checks that need a real browser, mailbox or site. Everything else runs with `npm test`.

Don't write codes, addresses or names in the result column.

Before you start, run `npm run build` and reload the extension in `brave://extensions`.

## Sign-in and email

| Check | Steps | Expected | Result |
|---|---|---|---|
| Sign in from scratch in Brave. | Remove the extension's access in your Google account, restart Brave, open the popup, enter a sender and press Find code. | The sign-in window opens once. The popup closes, so open it and search again. The search then runs without signing in. | |
| Other sender. | Within 10 minutes of receiving a code, search for a different address on the same domain. | "No code from this sender in the last 10 minutes." | |

## Filling the demo page

Run `npm run demo` and open `http://localhost:5174`. Leave the sender email box empty, so no search starts. For each row, set the toggles, press Test, paste the code into the extension and click OK. Expected each time: the page shows "Code accepted".

| Input | Hints | Submit | Result |
|---|---|---|---|
| Single-digit boxes | On | Click verify | |
| Single-digit boxes | On | On its own | |
| Single-digit boxes | Off | Click verify | |
| Single-digit boxes | Off | On its own | |
| One box | On | Click verify | |
| One box | On | On its own | |
| One box | Off | Click verify | |
| One box | Off | On its own | |

## End to end

| Check | Steps | Expected | Result |
|---|---|---|---|
| One click on the demo page. | Press Test on the demo page. From a second email account, send yourself "Your code is" with that code. Enter that account's address in the sender email box, then click the extension. | The popup shows the address and searches on its own. The page shows "Code accepted" without another click. | |
| Older code on the demo page. | Press Test on the demo page. From a second email account, send yourself "Your code is" with that code, then a newer email with a wrong code. Enter that sender on the page and click the extension. Mail from your own account is not searched. | The wrong code is tried first, then the older one. The page shows "Code accepted". | |
| One real code request from a real site. | On the site, click send code and wait for the email. Then open the extension, enter the sender and press Find code. | The code is found, filled in and accepted by the site. | |
