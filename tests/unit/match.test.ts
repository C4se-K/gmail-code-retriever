import { describe, expect, test } from "vitest";
import { getSender } from "../../src/check";
import type { GmailMessage } from "../../src/gmail";
import { getSiteName, isSenderOfSite, queueCodes } from "../../src/match";

function makeEmail(from: string, text = "", date = 0): GmailMessage {
  return {
    id: "test",
    threadId: "test",
    snippet: "",
    internalDate: String(date),
    payload: {
      mimeType: "text/plain",
      headers: [{ name: "From", value: from }],
      body: { size: text.length, data: btoa(text) },
    },
  };
}

function isConfirmed(pageUrl: string, from: string): boolean {
  return isSenderOfSite(pageUrl, getSender(makeEmail(from)));
}

describe("the sender belongs to the website", () => {
  test.each([
    ["same domain", "https://github.com/login?a=b#c", "noreply@github.com"],
    ["subdomain on the sender", "https://github.com/", "a@mail.github.com"],
    ["subdomain on the page", "https://login.github.com/", "a@github.com"],
    ["different subdomains", "https://login.github.com/", "a@mail.github.com"],
    ["upper case", "https://GitHub.com/", "GitHub <NoReply@GITHUB.com>"],
    ["a co.uk site", "https://www.shop.co.uk/", "a@mail.shop.co.uk"],
    ["YouTube, sent by Google", "https://www.youtube.com/", "a@accounts.google.com"],
    ["Live, sent by Microsoft", "https://login.live.com/", "a@accountprotection.microsoft.com"],
    ["a mailbox provider's subdomain", "https://account.proton.me/", "a@notify.proton.me"],
  ])("%s", (_title, pageUrl, from) => {
    expect(isConfirmed(pageUrl, from)).toBe(true);
  });
});

describe("the sender does not belong to the website", () => {
  test.each([
    ["a lookalike sender", "https://github.com/", "a@notgithub.com"],
    ["a lookalike page", "https://notgithub.com/", "a@github.com"],
    ["the name as a subdomain of the sender", "https://github.com/", "a@github.com.evil.com"],
    ["the name as a subdomain of the page", "https://github.com.evil.com/", "a@github.com"],
    ["the name only in the page's path", "https://evil.com/github.com", "a@github.com"],
    ["the name as the page's username", "https://github.com@evil.com/", "a@github.com"],
    ["another ending", "https://github.com/", "a@github.org"],
    ["two co.uk sites", "https://shop.co.uk/", "a@other.co.uk"],
    ["two github.io sites", "https://alice.github.io/", "a@bob.github.io"],
    ["the address only in the name", "https://github.com/", '"a@github.com" <x@evil.com>'],
    ["two companies", "https://www.youtube.com/", "a@microsoft.com"],
    ["a gmail.com address on Google", "https://accounts.google.com/", "a@gmail.com"],
    ["a live.com address on Microsoft", "https://login.live.com/", "a@live.com"],
    ["localhost", "http://localhost:5174/", "a@localhost"],
    ["an IP address", "http://127.0.0.1/", "a@127.0.0.1"],
    ["a browser page", "chrome://extensions/", "a@extensions"],
    ["no sender", "https://github.com/", ""],
  ])("%s", (_title, pageUrl, from) => {
    expect(isConfirmed(pageUrl, from)).toBe(false);
  });
});

describe("the domain shown for a page", () => {
  test.each([
    ["https://login.github.com/session?a=b", "github.com"],
    ["https://www.shop.co.uk/", "shop.co.uk"],
    ["http://localhost:5174/", "localhost"],
    ["http://127.0.0.1:8080/", "127.0.0.1"],
  ])("%s", (pageUrl, name) => {
    expect(getSiteName(pageUrl)).toBe(name);
  });
});

describe("queue", () => {
  const PAGE = "https://github.com/login";

  test("confirmed codes come first, each group newest first", () => {
    const emails = [
      // Fewer digits, so sorting the dates as text would go wrong.
      makeEmail("a@github.com", "Your code: 111111", 900),
      makeEmail("a@example.com", "Your code: 222222", 2000),
      makeEmail("a@mail.github.com", "Your code: 333333", 3000),
      makeEmail("a@github.com", "Welcome!", 4000),
      makeEmail("a@notgithub.com", "Your code: 555555", 5000),
    ];
    const before = [...emails];
    const queue = queueCodes(emails, PAGE, 6);
    expect(queue.map(({ code, confirmed }) => [code, confirmed])).toEqual([
      ["333333", true],
      ["111111", true],
      ["555555", false],
      ["222222", false],
    ]);
    expect(queue[0].sender.email).toBe("a@mail.github.com");
    expect(emails).toEqual(before);
  });

  test.each([
    ["only codes with n digits are kept", 6, ["012345"]],
    ["a leading zero counts as a digit", 4, ["0123"]],
    ["all codes are kept when n is unknown", undefined, ["12345678", "0123", "012345"]],
  ])("%s", (_title, n, codes) => {
    const emails = [
      makeEmail("a@github.com", "Your code: 012345", 1000),
      makeEmail("a@github.com", "Your code: 0123", 2000),
      makeEmail("a@github.com", "Your code: 12345678", 3000),
    ];
    expect(queueCodes(emails, PAGE, n).map(({ code }) => code)).toEqual(codes);
  });

  test("each code keeps the id of its own email", () => {
    const emails = [
      { ...makeEmail("a@example.com", "Your code: 222222", 2000), id: "x" },
      { ...makeEmail("a@github.com", "Welcome!", 1500), id: "y" },
      { ...makeEmail("a@github.com", "Your code: 111111", 1000), id: "z" },
    ];
    const queue = queueCodes(emails, PAGE, 6);
    expect(queue.map(({ code, emailId }) => [code, emailId])).toEqual([
      ["111111", "z"],
      ["222222", "x"],
    ]);
  });

  test("no codes give an empty queue", () => {
    expect(queueCodes([], PAGE, 6)).toEqual([]);
    expect(queueCodes([makeEmail("a@github.com", "Hi")], PAGE, 6)).toEqual([]);
  });
});
