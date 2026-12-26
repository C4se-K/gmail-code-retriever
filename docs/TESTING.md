# Manual checks

Checks that need a real browser, mailbox or site. Everything else runs with `npm test`.

Don't write codes, addresses or names in the result column.

"Blocked" means the check can't be done yet: the popup doesn't scan Gmail at the moment (D-029).

Before you start, run `npm run build` and reload the extension in `brave://extensions`.

## Sign-in and email

| Check | Steps | Expected | Result |
|---|---|---|---|
| Sign in from scratch in Brave. Blocked. | Remove the extension's access in your Google account, restart Brave, open the popup and sign in. | The sign-in window opens once, then the popup shows the email count. | |
| One day of real mail. Blocked. | Set the scan to 1 day, open the popup and compare each found code with its email. | Write down how many found codes are real and how many are false. | |

## Filling the demo page

Run `npm run demo` and open `http://localhost:5174`. For each row, set the toggles, press Test, paste the code into the extension and click OK. Expected each time: the page shows "Code accepted".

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
| One real code request from a real site. Blocked. | On the site, click send code, then click the extension. | The code is found, filled in and accepted by the site. | |
