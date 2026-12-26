/**
 * Domains that belong to the same company, so one may send the codes of
 * another. Kept by hand. Only registrable domains, without a subdomain.
 */
export const COMPANY_GROUPS: string[][] = [
  ["google.com", "youtube.com"],
  [
    "microsoft.com",
    "live.com",
    "outlook.com",
    "office.com",
    "microsoftonline.com",
    "xbox.com",
  ],
  [
    "meta.com",
    "facebook.com",
    "facebookmail.com",
    "instagram.com",
    "whatsapp.com",
    "threads.com",
    "threads.net",
  ],
  [
    "amazon.com",
    "amazon.ca",
    "amazon.co.jp",
    "amazon.co.uk",
    "amazon.de",
    "twitch.tv",
  ],
  ["apple.com", "icloud.com"],
  ["sony.com", "playstation.com", "sonyentertainmentnetwork.com"],
];

/** Anyone can get an address here, so it says nothing about the company. */
export const PUBLIC_MAILBOXES = new Set([
  "gmail.com",
  "googlemail.com",
  "outlook.com",
  "hotmail.com",
  "live.com",
  "msn.com",
  "icloud.com",
  "me.com",
  "mac.com",
  "yahoo.com",
  "ymail.com",
  "aol.com",
  "proton.me",
  "protonmail.com",
  "gmx.com",
  "gmx.net",
  "mail.com",
  "zoho.com",
]);
