import { runInTab } from "./tab";

export interface FillReport {
  /** Undefined if no code field was recognised. */
  input?: "split" | "single";
  boxes: number;
  /** Whether the field's label, placeholder or HTML says it is for a code. */
  hints: boolean;
  /** Text of the verify button. Undefined if there is none. */
  button?: string;
  filled: boolean;
  clicked: boolean;
}

/**
 * Finds the code field on the page, fills it and clicks verify. With `fill`
 * off, it only reports what it found. Without a code, it only counts the split
 * boxes. Runs inside the page, so it can't use anything defined outside its own
 * body.
 */
async function fillPage(
  code: string | null,
  fill: boolean,
): Promise<FillReport> {
  const TEXT_TYPES = ["text", "tel", "number", "password"];
  const CODE_HINT =
    /one-time-code|\b(otp|totp|2fa|mfa|passcode)\b|verif|(?<!(zip|postal|country|area|promo|discount|coupon|referral|invite)[\W_]?)code\b/i;
  const VERIFY_TEXT = /\b(verify|confirm|submit|continue)\b/i;
  const OTHER_ACTION = /\b(resend|send|cancel|back|another)\b/i;

  function isVisible(element: HTMLElement): boolean {
    return element.checkVisibility({
      opacityProperty: true,
      visibilityProperty: true,
    });
  }

  function hasHints(input: HTMLInputElement): boolean {
    const texts = [
      input.autocomplete,
      input.name,
      input.id,
      input.placeholder,
      input.getAttribute("aria-label") ?? "",
      ...[...(input.labels ?? [])].map((label) => label.textContent ?? ""),
    ];
    // Separated, so "otpCode" and "code_1" count as words.
    return texts.some((text) =>
      CODE_HINT.test(
        text.replace(/([a-z])([A-Z])/g, "$1 $2").replace(/[_\d]+/g, " "),
      ),
    );
  }

  /**
   * One-character boxes that belong together, one for each digit. Takes the
   * closest group with `min` to `max` boxes.
   */
  function findSplit(
    inputs: HTMLInputElement[],
    min: number,
    max: number,
  ): HTMLInputElement[] {
    const boxes = inputs.filter((input) => input.maxLength === 1);
    for (const box of boxes) {
      // Goes outwards, since each box may have a wrapper of its own.
      let parent = box.parentElement;
      while (parent) {
        const group = boxes.filter((other) => parent!.contains(other));
        if (group.length > max) break;
        if (group.length >= min) return group;
        parent = parent.parentElement;
      }
    }
    return [];
  }

  function findSingle(
    inputs: HTMLInputElement[],
    length: number,
  ): HTMLInputElement | undefined {
    const candidates = inputs.filter(
      (input) => input.maxLength === -1 || input.maxLength >= length,
    );
    const hinted = candidates.filter(hasHints);
    if (hinted.length > 0) {
      return (
        hinted.find((input) => input.autocomplete === "one-time-code") ??
        hinted[0]
      );
    }
    const sameLength = candidates.filter(
      (input) => input.maxLength === length,
    );
    if (sameLength.length === 1) return sameLength[0];
    // A lone password box is a login, not a code.
    return inputs.length === 1 && inputs[0].type !== "password"
      ? candidates[0]
      : undefined;
  }

  function buttonText(button: HTMLElement): string {
    const text =
      button instanceof HTMLInputElement ? button.value : button.textContent;
    return (text || button.getAttribute("aria-label") || "")
      .replace(/\s+/g, " ")
      .trim();
  }

  function findButton(field: HTMLInputElement): HTMLElement | undefined {
    const selector =
      'button, input[type="submit"], input[type="button"], [role="button"]';
    function pick(root: Element): HTMLElement | undefined {
      const buttons = [...root.querySelectorAll<HTMLElement>(selector)].filter(
        (button) => isVisible(button) && !OTHER_ACTION.test(buttonText(button)),
      );
      return (
        buttons.find((button) => VERIFY_TEXT.test(buttonText(button))) ??
        buttons.find(
          (button) =>
            (button instanceof HTMLButtonElement ||
              button instanceof HTMLInputElement) &&
            button.type === "submit" &&
            button.form !== null,
        )
      );
    }
    if (field.form) return pick(field.form);
    // Without a form, the closest button around the field.
    let parent = field.parentElement;
    while (parent) {
      const button = pick(parent);
      if (button) return button;
      parent = parent.parentElement;
    }
    return undefined;
  }

  function type(input: HTMLInputElement, value: string): void {
    input.focus();
    // The browser's own setter, since React hides changes made through its own.
    Object.getOwnPropertyDescriptor(
      HTMLInputElement.prototype,
      "value",
    )!.set!.call(input, value);
    input.dispatchEvent(
      new InputEvent("input", {
        bubbles: true,
        data: value,
        inputType: "insertText",
      }),
    );
    input.dispatchEvent(new Event("change", { bubbles: true }));
  }

  const inputs = [...document.querySelectorAll("input")].filter(
    (input) =>
      TEXT_TYPES.includes(input.type) &&
      !input.disabled &&
      !input.readOnly &&
      isVisible(input),
  );
  if (code === null) {
    // The lengths a code can have, as in check.ts.
    const boxes = findSplit(inputs, 4, 8).length;
    return { boxes, hints: false, filled: false, clicked: false };
  }

  const split = findSplit(inputs, code.length, code.length);
  const single =
    split.length > 0 ? undefined : findSingle(inputs, code.length);
  const fields = single ? [single] : split;
  if (fields.length === 0) {
    return { boxes: 0, hints: false, filled: false, clicked: false };
  }

  // Looked up before filling, since the page may change once it is full.
  const button = findButton(fields[0]);
  const report: FillReport = {
    input: single ? "single" : "split",
    boxes: fields.length,
    hints: fields.some(hasHints),
    button: button && buttonText(button),
    filled: false,
    clicked: false,
  };
  if (!fill) return report;

  fields.forEach((field, index) => type(field, single ? code : code[index]));
  report.filled = fields.map((field) => field.value).join("") === code;

  if (button && report.filled) {
    // Many pages enable the button only after they have seen the code.
    await new Promise((resolve) => setTimeout(resolve, 100));
    const disabled = button.matches(':disabled, [aria-disabled="true"]');
    if (button.isConnected && !disabled) {
      button.click();
      report.clicked = true;
    }
  }
  return report;
}

async function runFillPage(
  tabId: number,
  code: string | null,
  fill: boolean,
): Promise<FillReport> {
  const report = await runInTab(tabId, fillPage, [code, fill]);
  if (!report) throw new Error("The page returned no result");
  return report;
}

/** Fills the code into the page and clicks verify. */
export function fillCode(tabId: number, code: string): Promise<FillReport> {
  return runFillPage(tabId, code, true);
}

/** Reports the field this code would go into, without touching the page. */
export function findField(tabId: number, code: string): Promise<FillReport> {
  return runFillPage(tabId, code, false);
}

/**
 * How many one-character boxes the page has for the code, which is the code's
 * length. Undefined if there are none, as with a single input.
 */
export async function countSplitBoxes(
  tabId: number,
): Promise<number | undefined> {
  const { boxes } = await runFillPage(tabId, null, false);
  return boxes > 0 ? boxes : undefined;
}
