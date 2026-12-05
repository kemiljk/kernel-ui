/**
 * Fails when a behaviour implemented twice — once in `@kernelui-lib/react`
 * and once in `@kernelui-lib/elements`, because the packages don't share
 * runtime code — has drifted between the copies.
 *
 * The copies below are the same program. A comment saying "kept in
 * lockstep" does not keep them there: Sheet's `snapTo()` ignored snap
 * points on every side but bottom, and the fix (5720081, PR #134) had to
 * be typed into both `sheetDrag.ts` files, with the regression test living
 * only in the React package. This compares the program, comments stripped,
 * so a comment may name the package it lives in and the code may not differ.
 *
 * Usage: node scripts/check-lockstep.mjs
 */
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");

/** [react copy, elements copy]. Same program, twice. */
const PAIRS = [
  ["packages/react/src/utils/codeTokens.ts", "packages/elements/src/utils/codeTokens.ts"],
  ["packages/react/src/utils/exitTransition.ts", "packages/elements/src/utils/exitTransition.ts"],
  ["packages/react/src/utils/focusReturn.ts", "packages/elements/src/utils/focusReturn.ts"],
  ["packages/react/src/utils/fuzzy.ts", "packages/elements/src/utils/fuzzy.ts"],
  ["packages/react/src/utils/gesture.ts", "packages/elements/src/utils/gesture.ts"],
  ["packages/react/src/utils/listMotion.ts", "packages/elements/src/utils/listMotion.ts"],
  ["packages/react/src/utils/markdown.ts", "packages/elements/src/utils/markdown.ts"],
  ["packages/react/src/utils/menuFocus.ts", "packages/elements/src/utils/menuFocus.ts"],
  ["packages/react/src/utils/popoverReasons.ts", "packages/elements/src/utils/popoverReasons.ts"],
  ["packages/react/src/utils/scrollEdges.ts", "packages/elements/src/utils/scrollEdges.ts"],
  ["packages/react/src/utils/sheetDrag.ts", "packages/elements/src/utils/sheetDrag.ts"],
  ["packages/react/src/utils/snapPoints.ts", "packages/elements/src/utils/snapPoints.ts"],
  ["packages/react/src/utils/spatialMove.ts", "packages/elements/src/utils/spatialMove.ts"],
  ["packages/react/src/utils/spring.ts", "packages/elements/src/utils/spring.ts"],
  ["packages/react/src/utils/tooltipGroup.ts", "packages/elements/src/utils/tooltipGroup.ts"],
  ["packages/react/src/components/SchemaRenderer/schema.ts", "packages/elements/src/components/SchemaRenderer/schema.ts"],
  ["packages/react/src/components/Toast/toastSwipe.ts", "packages/elements/src/components/Toast/toastSwipe.ts"],
];

/** Comments out, strings kept, so a note can differ and a string cannot. */
function stripComments(source) {
  let out = "";
  let i = 0;
  let state = "code";
  while (i < source.length) {
    const char = source[i];
    const next = source[i + 1];
    if (state === "code") {
      if (char === "/" && next === "/") {
        state = "line";
        i += 2;
        continue;
      }
      if (char === "/" && next === "*") {
        state = "block";
        i += 2;
        continue;
      }
      if (char === "'") state = "sq";
      else if (char === '"') state = "dq";
      else if (char === "`") state = "tmpl";
      out += char;
      i += 1;
      continue;
    }
    if (state === "line") {
      if (char === "\n") {
        state = "code";
        out += char;
      }
      i += 1;
      continue;
    }
    if (state === "block") {
      if (char === "*" && next === "/") {
        state = "code";
        i += 2;
        continue;
      }
      if (char === "\n") out += "\n";
      i += 1;
      continue;
    }
    out += char;
    if (char === "\\") {
      out += source[i + 1] ?? "";
      i += 2;
      continue;
    }
    if ((state === "sq" && char === "'") || (state === "dq" && char === '"') || (state === "tmpl" && char === "`")) {
      state = "code";
    }
    i += 1;
  }
  return out.replace(/[ \t]+$/gm, "").replace(/\n{3,}/g, "\n\n").trim();
}

function unifiedDiff(reactPath, elementsPath, react, elements) {
  const dir = mkdtempSync(join(tmpdir(), "lockstep-"));
  const left = join(dir, "react");
  const right = join(dir, "elements");
  writeFileSync(left, `${react}\n`);
  writeFileSync(right, `${elements}\n`);
  let diff = "";
  try {
    execFileSync("diff", ["-u", "--label", reactPath, "--label", elementsPath, left, right], { encoding: "utf8" });
  } catch (error) {
    diff = error.stdout?.toString() ?? "";
  }
  rmSync(dir, { recursive: true, force: true });
  return diff;
}

const failures = [];

for (const [reactPath, elementsPath] of PAIRS) {
  const react = stripComments(readFileSync(join(root, reactPath), "utf8"));
  const elements = stripComments(readFileSync(join(root, elementsPath), "utf8"));
  if (react === elements) continue;
  failures.push({ reactPath, elementsPath, diff: unifiedDiff(reactPath, elementsPath, react, elements) });
}

if (failures.length > 0) {
  console.error("[check-lockstep] these copies have drifted. The same change belongs in both files:");
  for (const { reactPath, elementsPath, diff } of failures) {
    console.error(`\n  ${reactPath}\n  ${elementsPath}\n${diff}`);
  }
  process.exit(1);
}

console.log(`[check-lockstep] ok (${PAIRS.length} copies match).`);
