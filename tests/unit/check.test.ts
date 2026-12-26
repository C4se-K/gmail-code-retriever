import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, test } from "vitest";
import { check, type CheckResult } from "../../src/check";
import { readEml } from "../helpers/eml";

const FIXTURES = join(import.meta.dirname, "../fixtures");
const SAMPLES = join(FIXTURES, "emails");
const EXPECTED = join(SAMPLES, "expected.json");

function checkFile(path: string): CheckResult {
  const results = check([readEml(path)], 6, "https://example.com");
  expect(results).toHaveLength(1);
  return results[0];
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
      const { sender } = checkFile(path);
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
      expect(checkFile(path).code).toBe(code);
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
    expect(checkFile(syntheticPath(name)).code).toBe(code);
  });

  test("a base64url body is decoded and the code found", () => {
    const path = syntheticPath("base64url");
    // Without these two characters it would be the same as plain base64.
    const data = readEml(path).payload.body?.data;
    expect(data).toContain("-");
    expect(data).toContain("_");
    expect(checkFile(path).code).toBe("739105");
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
    const { code } = checkFile(syntheticPath(name));
    test.fails(title, () => {
      expect(code ?? "none").toMatch(expected);
    });
  }
});
