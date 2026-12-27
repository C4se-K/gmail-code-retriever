import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { readSkipped, remember } from "../../src/tried";

beforeEach(() => {
  const items: Record<string, unknown> = {};
  vi.stubGlobal("chrome", {
    storage: {
      session: {
        get: async (key: string) => ({ [key]: items[key] }),
        // Stored as JSON, as Chrome does.
        set: async (added: object) =>
          void Object.assign(items, JSON.parse(JSON.stringify(added))),
      },
    },
  });
});

afterEach(() => vi.unstubAllGlobals());

test("nothing is skipped at first", async () => {
  expect(await readSkipped("example.com")).toEqual(new Set());
});

test("an accepted email is skipped on every site", async () => {
  await remember(["a"]);
  expect(await readSkipped("example.com")).toEqual(new Set(["a"]));
  expect(await readSkipped("example.org")).toEqual(new Set(["a"]));
});

test("a rejected email is skipped only on the site that rejected it", async () => {
  await remember(["a"], "example.com");
  expect(await readSkipped("example.com")).toEqual(new Set(["a"]));
  expect(await readSkipped("example.org")).toEqual(new Set());
});

test("later emails are added to the earlier ones", async () => {
  await remember(["a", "b"], "example.com");
  await remember(["c"]);
  expect(await readSkipped("example.com")).toEqual(new Set(["a", "b", "c"]));
  expect(await readSkipped("example.org")).toEqual(new Set(["c"]));
});
