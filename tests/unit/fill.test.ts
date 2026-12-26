// @vitest-environment happy-dom
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { fillCode, findField } from "../../src/fill";

/** Without the script tag, which can't load here. The tests import it. */
const DEMO_BODY = readFileSync(
  join(import.meta.dirname, "../../demo/index.html"),
  "utf8",
)
  .match(/<body>([\s\S]*)<\/body>/)![1]
  .replace(/<script[\s\S]*?<\/script>/g, "");

function text(id: string): string {
  return document.getElementById(id)?.textContent ?? "";
}

/** Sets the demo page's toggles, presses Test and returns the new code. */
function generateCode(settings: Record<string, string>): string {
  for (const [name, value] of Object.entries(settings)) {
    const radios = document.querySelectorAll<HTMLInputElement>(
      `input[name="${name}"]`,
    );
    // All of them, since happy-dom otherwise still finds the old one as
    // ":checked".
    for (const radio of radios) radio.checked = radio.value === value;
    radios[0].dispatchEvent(new Event("change", { bubbles: true }));
  }
  document.getElementById("test")!.click();
  const code = text("code");
  expect(code).toMatch(/^\d{6}$/);
  return code;
}

beforeEach(async () => {
  document.body.innerHTML = DEMO_BODY;
  vi.resetModules();
  // @ts-expect-error The demo page is plain JavaScript without types.
  await import("../../demo/demo.js");

  vi.stubGlobal("chrome", {
    tabs: { query: vi.fn(async () => [{ id: 1 }]) },
    scripting: {
      executeScript: vi.fn(
        async ({ func, args }: { func: Function; args: unknown[] }) => {
          // Rebuilt from its source as Chrome does, so using anything from
          // outside its own body fails here too.
          const rebuilt = new Function(`return (${func})`)();
          return [{ result: await rebuilt(...args) }];
        },
      ),
    },
  });
});

afterEach(() => vi.unstubAllGlobals());

const combinations = ["single", "split"].flatMap((layout) =>
  ["on", "off"].flatMap((hints) =>
    ["auto", "button"].map((submit) => ({ layout, hints, submit })),
  ),
);

describe.each(combinations)(
  "input: $layout, hints: $hints, submit: $submit",
  (settings) => {
    test("the generated code is accepted", async () => {
      const report = await fillCode(generateCode(settings));
      expect(text("result")).toBe("Code accepted");
      expect(report).toMatchObject({
        input: settings.layout,
        hints: settings.hints === "on",
        filled: true,
        clicked: settings.submit === "button",
      });
    });

    test("a wrong code is refused", async () => {
      const code = generateCode(settings);
      const wrong = code.slice(0, 5) + ((Number(code[5]) + 1) % 10);
      await fillCode(wrong);
      expect(text("result")).toBe("Wrong code");
    });
  },
);

test("findField reports the field without typing or clicking", async () => {
  const code = generateCode({ layout: "single", hints: "on", submit: "button" });
  const report = await findField(code);
  expect(report).toMatchObject({
    input: "single",
    button: "Verify",
    filled: false,
    clicked: false,
  });
  expect(document.querySelector<HTMLInputElement>("#form input")!.value).toBe("");
  expect(text("result")).toBe("");
});

test("an accepted code leaves no field behind, a wrong one does", async () => {
  const code = generateCode({ layout: "split", hints: "off", submit: "auto" });
  await fillCode(code === "000000" ? "111111" : "000000");
  expect((await findField(code)).input).toBe("split");
  await fillCode(code);
  expect((await findField(code)).input).toBeUndefined();
});
