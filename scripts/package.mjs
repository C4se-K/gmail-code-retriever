// Zips the build, for people who install the extension by hand.
import { execFileSync } from "node:child_process";
import { mkdirSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { join, resolve } from "node:path";

const { version } = JSON.parse(readFileSync("dist/manifest.json", "utf8"));
const zip = resolve(`release/gmail-code-retriever-${version}.zip`);
mkdirSync("release", { recursive: true });
rmSync(zip, { force: true });

// The one built into Windows can write zips. Another one may come first in the
// path, such as the one from Git, which can't.
const tar =
  process.platform === "win32"
    ? join(process.env.SystemRoot, "System32", "tar.exe")
    : "tar";
execFileSync(tar, ["-a", "-c", "-f", zip, "-C", "dist", ...readdirSync("dist")], {
  stdio: "inherit",
});
console.log(`Created ${zip}`);
