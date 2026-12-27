# Manual checks

Checks that need a real browser, mailbox or site. Everything else runs with `npm test`.

Don't write codes, addresses or names in the result column.

Before you start, run `npm run build` and reload the extension in `brave://extensions`.

## Sign-in and email

| Check | Steps | Expected | Result |
|---|---|---|---|
| Sign in from scratch in Brave. | Remove the extension's access in your Google account, restart Brave, open the demo page, press Test, and send yourself "Your code is" with that code from a second email account. Then click the extension. | The sign-in window opens once and the popup closes. After signing in, the page shows "Code accepted" without another click. | |
| Domain on a real site. | Open a site on a subdomain, such as `https://docs.github.com`, and click the extension. | The popup shows the domain without the subdomain, such as `github.com`. | |
| Not a website. | Open `brave://extensions` and click the extension. | "This page can't be read." No domain is shown. | |
| No code. | When no code has arrived for more than 10 minutes, click the extension on any website and wait. | "No code yet. Still checking…" for about 40 seconds, then "No code in the last 10 minutes." | |

## Background and switch

Use the demo page: run `npm run demo` and open `http://localhost:5174`. Send the emails from a second account, with "Your code is" and the code shown after pressing Test.

| Check | Steps | Expected | Result |
|---|---|---|---|
| Popup closed. | Press Test, send the code and wait for the email. Click the extension and close the popup right away. | The page shows "Code accepted". | |
| Clicked before the email arrives. | Press Test, click the extension once, then send the code so that it arrives within 40 seconds. Don't click the extension again. | The code is filled in when the email arrives. The page shows "Code accepted". | |
| Another tab. | Same as above, but switch to another tab before the email arrives. | The code is filled in on the demo page, not on the other tab. | |
| Switch off. | Turn the switch off, close the popup and open it again. | Only the switch is shown, and it is off. Nothing is searched, also after restarting the browser. | |
| Off during a run. | Press Test, click the extension, turn the switch off, then send the code. | The code is not filled in. | |
| Switch on. | Press Test, send the code and wait for the email. Turn the switch on. | One run starts right away. The page shows "Code accepted". | |

## Filling the demo page

Run `npm run demo` and open `http://localhost:5174`. For each row, set the toggles and press Test. From a second email account, send yourself "Your code is" with that code, wait for it to arrive, then click the extension. Mail from your own account is not searched. Expected each time: the popup shows the domain `localhost`, and the page shows "Code accepted" without another click.

No sender belongs to `localhost`, so this also checks that unconfirmed codes are filled in.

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
| Older code on the demo page. | Press Test on the demo page. From a second email account, send yourself "Your code is" with that code, then a newer email with a wrong code. Then click the extension. | Only the wrong code is tried, since older codes are turned off (D-071). The popup ends with "None of the codes worked." | |
| Accepted code isn't tried again. | On the demo page, get a code accepted as above. Within 10 minutes, press Test again and click the extension. | The old code is listed in the popup, but not filled in. | |
| Rejected code isn't tried again. | Press Test on the demo page and send yourself a wrong code. Click the extension and wait until it gives up. Click it again, then send the right code within 40 seconds. | The wrong code is listed, but not filled in a second time. The right code is filled in, and the page shows "Code accepted". | |
| Confirmed before unconfirmed. | On a real site, click send code and wait for the email. From a second email account, send yourself "Your code is 000000". Then click the extension. | The site's own code is first in the list, although it is older, and is tried first. | |
| One real code request from a real site. | On the site, click send code and wait for the email. Then click the extension. | The popup shows the site's domain. The code is found, filled in and accepted by the site. | Nike: worked. The 8-digit code was filled in and verify was pressed automatically, with almost no delay after the email showed up in the inbox. The popup showed `nike.com`, a single input with hints, and the "Sign In" button clicked. Problem: the email was not archived. The popup said "No code has worked yet. Still checking…", although Nike had accepted the code. |

## Archiving

Use the demo page, and send the emails from a second account. Give each email its own subject, since Gmail shows emails with the same subject as one conversation.

| Check | Steps | Expected | Result |
|---|---|---|---|
| Only the right email, from the inbox. | Press Test and send yourself "Your code is" with a wrong code, then a newer email with the right code. Wait for both, then click the extension. | The page shows "Code accepted". The email with the right code is in All Mail but not in the inbox. The one with the wrong code is still in the inbox. | |
| From spam. | Press Test, send the code and wait for the email. Move it to spam, then click the extension. | The page shows "Code accepted". The email is in All Mail, and in neither spam nor the inbox. | |
| No code accepted. | Press Test, send yourself a wrong code and click the extension. Wait until it gives up. | "None of the codes worked." The email is still in the inbox. | |
