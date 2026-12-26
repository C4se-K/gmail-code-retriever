import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, test } from "vitest";
import { check, getSender } from "../../src/check";
import type { GmailMessage } from "../../src/gmail";
import { readEml } from "../helpers/eml";

const FIXTURES = join(import.meta.dirname, "../fixtures");
const SAMPLES = join(FIXTURES, "emails");
const EXPECTED = join(SAMPLES, "expected.json");

/** The code found in an email when its own sender is the expected one. */
function findCodeIn(path: string): string | undefined {
  const email = readEml(path);
  const { email: address } = getSender(email);
  expect(address).toContain("@");
  return check([email], 6, address)[0]?.code;
}

function syntheticPath(name: string): string {
  return join(FIXTURES, "synthetic", `${name}.eml`);
}

describe("real sample emails", () => {
  interface Expected {
    file: string;
    domain: string;
    code: string;
  }

  const samples: Expected[] = existsSync(EXPECTED)
    ? JSON.parse(readFileSync(EXPECTED, "utf8"))
    : [];

  if (samples.length === 0) {
    console.warn(
      "SKIPPED: real sample emails. tests/fixtures/emails/expected.json is " +
        "missing. The samples are private and not in git, so this is normal " +
        "on a fresh clone.",
    );
    test.skip("sender and code (samples not on this machine)", () => {});
  }

  for (const { file, domain, code } of samples) {
    const path = join(SAMPLES, file);
    const missing = !existsSync(path);
    if (missing) {
      console.warn(`SKIPPED: tests/fixtures/emails/${file} is missing.`);
    }

    test.skipIf(missing)(`${file}: sender email and domain`, () => {
      const sender = getSender(readEml(path));
      const from = readFileSync(path, "latin1").match(
        /^From:.*(?:\r?\n[ \t].*)*/im,
      )?.[0];
      expect(sender.domain).toBe(domain);
      expect(sender.email).toMatch(/^[^\s<>@]+@[^\s<>@]+$/);
      expect(sender.email.endsWith(`@${domain}`)).toBe(true);
      // A boolean, so a failure doesn't print the header.
      expect(from?.toLowerCase().includes(sender.email)).toBe(true);
    });

    test.skipIf(missing)(`${file}: code`, () => {
      expect(findCodeIn(path)).toBe(code);
    });
  }
});

describe("synthetic emails", () => {
  test.each([
    ["an email with no code returns no code", "no-code", undefined],
    ["only a zip code and a year returns no code", "zip-and-year", undefined],
    ["a code only in the subject is found", "subject-only", "482913"],
    ['"123456 is your code" is found', "code-first", "123456"],
    ["a leading zero is kept", "leading-zero", "012345"],
    ["a code in an html-only email is found", "html-only", "204867"],
    ["a zip code before the code is ignored", "zip-before-code", "615820"],
  ])("%s", (_title, name, code) => {
    expect(findCodeIn(syntheticPath(name))).toBe(code);
  });

  test("a base64url body is decoded and the code found", () => {
    const path = syntheticPath("base64url");
    // Without these two characters it would be the same as plain base64.
    const data = readEml(path).payload.body?.data;
    expect(data).toContain("-");
    expect(data).toContain("_");
    expect(findCodeIn(path)).toBe("739105");
  });
});

describe("sender and order", () => {
  const SENDER = "no-reply@example.com";

  function makeEmail(from: string, text: string, date = 0): GmailMessage {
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

  function codes(emails: GmailMessage[], sender = SENDER): string[] {
    return check(emails, 6, sender).map((result) => result.code);
  }

  test.each([
    ["another domain", "no-reply@example.org"],
    ["another address on the same domain", "news@example.com"],
    ["a longer address that contains it", "a-no-reply@example.com"],
    ["the address only in the name", `"${SENDER}" <x@example.org>`],
  ])("skipped: %s", (_title, from) => {
    expect(codes([makeEmail(from, "Your code: 123456")])).toEqual([]);
  });

  test("case and surrounding spaces are ignored", () => {
    const email = makeEmail("Shop <No-Reply@Example.com>", "Your code: 123456");
    expect(codes([email], " NO-REPLY@example.com ")).toEqual(["123456"]);
  });

  test("codes are newest first, without the emails that have none", () => {
    const emails = [
      makeEmail(SENDER, "Your code: 222222", 2000),
      makeEmail(SENDER, "Welcome!", 4000),
      // Fewer digits, so sorting the dates as text would go wrong.
      makeEmail(SENDER, "Your code: 111111", 900),
      makeEmail(SENDER, "Your code: 333333", 3000),
    ];
    const before = [...emails];
    expect(codes(emails)).toEqual(["333333", "222222", "111111"]);
    expect(emails).toEqual(before);
  });
});

// These describe what should happen but doesn't yet. When one is solved, its
// test turns red: change `test.fails` to `test` then.
describe("known limitations (expected to fail)", () => {
  const limitations: [string, string, RegExp][] = [
    ["codes with a letter prefix, G-123456", "limit-letter-prefix", /^(G-)?123456$/],
    ["codes made of letters, ABC-DEF", "limit-letters", /^ABC-?DEF$/],
    ["split codes, 123 456", "limit-split", /^123 ?456$/],
    ['emails that never say "code"', "limit-no-code-word", /^123456$/],
    ["non-english emails", "limit-non-english", /^123456$/],
    ['"zip code 94107" is not a code', "limit-zip-code", /^none$/],
  ];

  for (const [title, name, expected] of limitations) {
    // Outside the test, so a broken email doesn't count as an expected failure.
    const code = findCodeIn(syntheticPath(name));
    test.fails(title, () => {
      expect(code ?? "none").toMatch(expected);
    });
  }
});
