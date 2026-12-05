/**
 * Fails when a `:popover-open` rule sets anything but the open/close motion.
 *
 * `:popover-open` stops matching the instant a popover starts closing, while
 * the panel is still on screen for the whole exit. `display` survives that,
 * because it is transitioned with `allow-discrete`. A layout property does
 * not: it snaps back to whatever the unconditional rule says, and the panel
 * re-lays-out while it animates away. The docs theme menu did this
 * (28295f0, flex-direction and gap inside the open rule), and the two
 * stacked sections collapsed into a gapless row for every close.
 *
 * Opacity, scale, translate and `transition` may stay. Reverting to the
 * unconditional rule is the exit. `display` may stay. Anything else
 * (flex-direction, gap, padding, a size, a colour) belongs on the rule that
 * matches while the panel is still visible.
 *
 * A genuine exception is allowlisted on the rule:
 *
 *   /* kernel-allow: popover-layout — reason *\/
 *
 * Usage: node scripts/check-popover-open.mjs
 */
import { readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");

const ROOTS = [
  "packages/react/src/components",
  "packages/elements/src/components",
  "packages/styles/src",
  "apps/docs/src",
];

/** Properties that are the open state or the exit. Everything else re-lays-out. */
const ALLOWED = new Set([
  "display",
  "opacity",
  "scale",
  "translate",
  "transform",
  "transform-origin",
  "filter",
  "rotate",
  "overlay",
  "visibility",
  "pointer-events",
  "transition",
  "transition-property",
  "transition-duration",
  "transition-timing-function",
  "transition-delay",
  "transition-behavior",
  "animation",
  "animation-name",
  "animation-duration",
  "animation-timing-function",
  "animation-delay",
  "animation-iteration-count",
  "animation-direction",
  "animation-fill-mode",
  "animation-play-state",
]);

const MARKER = /kernel-allow:\s*([a-z-]+(?:\s*,\s*[a-z-]+)*)\s*(?:—|–|-|:)\s*\S/;
const OPEN_SELECTOR = /(?<!:not\():popover-open\b/;

function walkCss(dir) {
  const files = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === "node_modules" || entry.name === "dist") continue;
    const path = join(dir, entry.name);
    if (entry.isDirectory()) files.push(...walkCss(path));
    else if (entry.name.endsWith(".css")) files.push(path);
  }
  return files;
}

function blankComments(css) {
  const comments = [];
  const blank = css.replace(/\/\*[\s\S]*?\*\//g, (match, offset) => {
    comments.push({ start: offset, end: offset + match.length, text: match });
    return match.replace(/[^\n]/g, " ");
  });
  return { blank, comments };
}

function matchingBrace(text, open) {
  let depth = 1;
  let cursor = open + 1;
  while (cursor < text.length && depth > 0) {
    if (text[cursor] === "{") depth += 1;
    else if (text[cursor] === "}") depth -= 1;
    cursor += 1;
  }
  return cursor - 1;
}

function declarations(text, from, to) {
  const found = [];
  let start = from;
  let paren = 0;
  let brace = 0;
  for (let cursor = from; cursor <= to; cursor += 1) {
    const char = text[cursor];
    if (brace > 0) {
      if (char === "{") brace += 1;
      else if (char === "}") {
        brace -= 1;
        if (brace === 0) start = cursor + 1;
      }
      continue;
    }
    if (char === "{") {
      brace = 1;
      continue;
    }
    if (char === "(") paren += 1;
    else if (char === ")") paren -= 1;
    if ((char === ";" && paren === 0) || cursor === to) {
      const raw = text.slice(start, cursor);
      const colon = raw.indexOf(":");
      if (colon !== -1) {
        const offset = raw.length - raw.trimStart().length;
        found.push({
          property: raw.slice(0, colon).trim().toLowerCase(),
          line: text.slice(0, start + offset).split("\n").length,
        });
      }
      start = cursor + 1;
    }
  }
  return found;
}

function allowedByComment(comments, from, to) {
  for (const comment of comments) {
    if (comment.end < from - 200 || comment.start > to) continue;
    if (comment.start >= from - 200 && comment.end <= to + 1 && MARKER.test(comment.text)) {
      const names = comment.text.match(MARKER)?.[1].split(",").map((name) => name.trim()) ?? [];
      if (names.includes("popover-layout")) return true;
    }
  }
  return false;
}

const failures = [];

for (const dir of ROOTS) {
  const base = join(root, dir);
  if (!statSync(base, { throwIfNoEntry: false })?.isDirectory()) continue;
  for (const file of walkCss(base)) {
    const css = readFileSync(file, "utf8");
    if (!css.includes(":popover-open")) continue;
    const { blank, comments } = blankComments(css);
    const rel = relative(root, file);

    function walk(from, to) {
      let segment = from;
      let cursor = from;
      while (cursor < to) {
        const char = blank[cursor];
        if (char === ";" || char === "}") segment = cursor + 1;
        else if (char === "{") {
          const close = matchingBrace(blank, cursor);
          const prelude = blank.slice(segment, cursor);
          if (OPEN_SELECTOR.test(prelude) && !allowedByComment(comments, segment, close)) {
            for (const decl of declarations(blank, cursor + 1, close)) {
              if (ALLOWED.has(decl.property)) continue;
              if (!/^[a-z-]+$/.test(decl.property)) continue;
              failures.push(
                `${rel}:${decl.line} \`${decl.property}\` is inside a :popover-open rule. ` +
                  `That selector stops matching when the close starts, so the property snaps back while the panel is still on screen. ` +
                  `Move it to the unconditional rule. display, opacity, scale, translate and transition may stay.`,
              );
            }
          }
          walk(cursor + 1, close);
          cursor = close;
          segment = close + 1;
        }
        cursor += 1;
      }
    }

    walk(0, blank.length);
  }
}

if (failures.length > 0) {
  console.error("[check-popover-open] failed:");
  for (const failure of failures) console.error(`  - ${failure}`);
  console.error(
    "\nStyle the panel on the rule that matches for the whole exit.\n" +
      "A real exception: /* kernel-allow: popover-layout — reason */",
  );
  process.exit(1);
}

console.log("[check-popover-open] ok");
