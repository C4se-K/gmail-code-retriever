// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { countSplitBoxes, fillCode, findField } from "../../src/fill";
import { DEMO_BODY, stubTab, TAB_ID } from "../helpers/page";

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

  stubTab();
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
      const report = await fillCode(TAB_ID, generateCode(settings));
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
      await fillCode(TAB_ID, wrong);
      expect(text("result")).toBe("Wrong code");
    });
  },
);

test("the demo page's copy button copies the generated code", async () => {
  const writeText = vi.fn(async (_text: string) => {});
  vi.stubGlobal("navigator", { clipboard: { writeText } });
  const copy = document.getElementById("copy")!;
  expect(copy.hidden).toBe(true);

  const code = generateCode({ layout: "single", hints: "on", submit: "button" });
  expect(copy.hidden).toBe(false);
  copy.click();
  await vi.waitFor(() => expect(copy.textContent).toBe("Copied"));
  expect(writeText).toHaveBeenCalledExactlyOnceWith(code);

  document.getElementById("test")!.click();
  expect(copy.textContent).toBe("Copy");
});

test("findField reports the field without typing or clicking", async () => {
  const code = generateCode({ layout: "single", hints: "on", submit: "button" });
  const report = await findField(TAB_ID, code);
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
  await fillCode(TAB_ID, code === "000000" ? "111111" : "000000");
  expect((await findField(TAB_ID, code)).input).toBe("split");
  await fillCode(TAB_ID, code);
  expect((await findField(TAB_ID, code)).input).toBeUndefined();
});

describe("counting the split boxes", () => {
  const box = '<span><input type="text" maxlength="1"></span>';

  test.each([
    ["split", 6],
    ["single", undefined],
  ])("demo page, %s", async (layout, n) => {
    for (const hints of ["on", "off"]) {
      generateCode({ layout, hints, submit: "button" });
      expect(await countSplitBoxes(TAB_ID)).toBe(n);
    }
  });

  test.each([
    ["4 boxes", box.repeat(4), 4],
    ["8 boxes", box.repeat(8), 8],
    ["3 + 3 boxes", `<div>${box.repeat(3)}</div>-<div>${box.repeat(3)}</div>`, 6],
    ["a lone box elsewhere", `<div>${box.repeat(6)}</div><div>${box}</div>`, 6],
    ["too few boxes", box.repeat(3), undefined],
    ["too many boxes", box.repeat(9), undefined],
    ["no fields", "", undefined],
  ])("%s", async (_title, html, n) => {
    document.body.innerHTML = `<form>${html}</form>`;
    expect(await countSplitBoxes(TAB_ID)).toBe(n);
  });

  test("nothing is typed or clicked", async () => {
    generateCode({ layout: "split", hints: "on", submit: "button" });
    const clicked = vi.fn();
    document.addEventListener("click", clicked);
    await countSplitBoxes(TAB_ID);
    document.removeEventListener("click", clicked);
    expect(clicked).not.toHaveBeenCalled();
    const inputs = document.querySelectorAll<HTMLInputElement>("#form input");
    expect([...inputs].map((input) => input.value).join("")).toBe("");
    expect(text("result")).toBe("");
  });
});
