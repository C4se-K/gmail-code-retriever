import { readFileSync } from "node:fs";
import { join } from "node:path";
import { vi } from "vitest";

/** Without the script tag, which can't load here. */
export const DEMO_BODY = readFileSync(
  join(import.meta.dirname, "../../demo/index.html"),
  "utf8",
)
  .match(/<body>([\s\S]*)<\/body>/)![1]
  .replace(/<script[\s\S]*?<\/script>/g, "");

export const TAB_ID = 1;

/** Makes the test's document the page in the tab. */
export function stubTab(): void {
  vi.stubGlobal("chrome", {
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
}
