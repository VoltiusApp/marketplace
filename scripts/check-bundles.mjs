#!/usr/bin/env node
// Checks that every plugin hosted here serves the bundle its source builds to, so reviewing the
// source really covers the code users run.
//
//   node scripts/check-bundles.mjs     needs `npm ci`; leaves the working tree unchanged

import { execSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "..");

/** esbuild names each module in a comment relative to the build folder, so the depth may differ. */
const withoutDepth = (bundle) => bundle.replace(/^(\s*\/\/ )(?:\.\.\/)+/gm, "$1");

/** Rebuilds a plugin and returns the result, then puts the committed bundle back. */
function rebuild(dir, bundlePath, committed) {
  // Removed first, so a build that writes somewhere else fails instead of matching itself.
  rmSync(bundlePath);
  try {
    execSync("npm run build", { cwd: dir, stdio: "pipe" });
    return readFileSync(bundlePath, "utf8");
  } finally {
    writeFileSync(bundlePath, committed);
  }
}

const failures = [];
for (const name of readdirSync(join(repoRoot, "plugins"))) {
  const dir = join(repoRoot, "plugins", name);
  const bundlePath = join(dir, "index.js");
  if (!existsSync(bundlePath)) continue;
  const committed = readFileSync(bundlePath, "utf8");
  let problem = null;
  try {
    if (withoutDepth(rebuild(dir, bundlePath, committed)) !== withoutDepth(committed))
      problem = "index.js differs from what the source builds to";
  } catch (e) {
    problem = `build failed\n${e.stderr ?? e.message}`;
  }
  if (problem) failures.push(`${name}: ${problem}`);
  else console.log(`${name}: OK`);
}

if (failures.length) {
  console.error("\nBundle check failed:");
  for (const f of failures) console.error(`  - ${f}`);
  console.error("\nRun `npm run build` in the plugin's folder, then `node scripts/stamp-hashes.mjs`, and commit both.");
  process.exit(1);
}
