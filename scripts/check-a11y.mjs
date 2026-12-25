#!/usr/bin/env node
/**
 * Accessibility check for every component, run with axe-core in a real
 * browser against the built docs site (apps/docs/dist), in light and dark.
 *
 * Scoped to each page's live examples (`.docs-example` and the playground
 * stage), because those are the components Kernel ships; the docs site's own
 * chrome is not part of the published packages. Fails on any serious or
 * critical violation; minor and moderate ones are listed but don't fail.
 *
 * Before scanning, islands are hydrated (Astro `client:visible`) and
 * auto-playing streams / one-shot fade-ins are allowed to settle — otherwise
 * axe flags StreamingMarkdown's mid-fade `.fresh` words as color-contrast
 * failures depending on engine timing.
 *
 * `Date` is pinned to FIXED_TIME so calendar demos (DatePicker /
 * DateRangePicker) always render the same month — including leading
 * outside days — instead of flipping with the wall clock. December 15
 * 2025 falls on a Monday-start month, so the first grid row always has
 * an adjacent-month cell for contrast to check.
 *
 * Usage: build the docs first (`bun run docs:build`), then
 *   node scripts/check-a11y.mjs            # all components
 *   node scripts/check-a11y.mjs button tabs   # only these slugs
 *   node scripts/check-a11y.mjs --browser=webkit        # chromium (default), firefox, webkit
 *   node scripts/check-a11y.mjs --browser=all           # each engine in turn
 *
 * Needs the engines for Playwright: in CI `bunx playwright install chromium
 * firefox webkit`; locally Chromium falls back to installed Chrome.
 */
import { createReadStream, existsSync, readFileSync, statSync } from "node:fs";
import { createServer } from "node:http";
import { extname, join } from "node:path";
import { AxeBuilder } from "@axe-core/playwright";
import { launchBrowser, parseBrowsers, withoutBrowserFlag } from "./lib/browsers.mjs";

const root = new URL("..", import.meta.url).pathname;
const dist = join(root, "apps/docs/dist");
if (!existsSync(dist)) {
  console.error("check-a11y: apps/docs/dist not found. Run `bun run docs:build` first.");
  process.exit(1);
}

/** Wall-clock freeze for demos that call `new Date()` (calendars, Footer year). */
const FIXED_TIME = new Date("2025-12-15T12:00:00");
/** Overrides `Date` / `Date.now` without faking timers, so hydration still runs. */
const PIN_DATE = `(() => {
  const fixed = ${FIXED_TIME.getTime()};
  const RealDate = Date;
  function FakeDate(...args) {
    if (new.target) return args.length === 0 ? new RealDate(fixed) : new RealDate(...args);
    return args.length === 0 ? RealDate(fixed) : RealDate(...args);
  }
  FakeDate.prototype = RealDate.prototype;
  FakeDate.now = () => fixed;
  FakeDate.parse = RealDate.parse;
  FakeDate.UTC = RealDate.UTC;
  globalThis.Date = FakeDate;
})();`;

const registry = JSON.parse(readFileSync(join(root, "apps/docs/public/registry.json"), "utf8"));
const engines = parseBrowsers(process.argv.slice(2), { script: "check-a11y" });
const only = withoutBrowserFlag(process.argv.slice(2));
const slugs = registry.components
  .filter((c) => c.status === "available")
  .map((c) => c.slug)
  .filter((slug) => only.length === 0 || only.includes(slug));

const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".svg": "image/svg+xml", ".png": "image/png", ".jpg": "image/jpeg", ".woff2": "font/woff2", ".ico": "image/x-icon", ".txt": "text/plain", ".md": "text/markdown" };
const server = createServer((req, res) => {
  let path = decodeURIComponent(new URL(req.url, "http://x").pathname);
  let file = join(dist, path);
  if (existsSync(file) && statSync(file).isDirectory()) file = join(file, "index.html");
  if (!existsSync(file)) {
    res.writeHead(404).end();
    return;
  }
  res.writeHead(200, { "Content-Type": TYPES[extname(file)] ?? "application/octet-stream" });
  createReadStream(file).pipe(res);
});
await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
const base = `http://127.0.0.1:${server.address().port}`;

/**
 * Astro `client:visible` islands only hydrate once scrolled into view, and
 * drop their `ssr` attribute when done. Scroll a real box into view, then
 * wait on that attribute — same target as check-patterns / screenshot-suite,
 * without a fixed poll sleep.
 */
async function waitForHydration(page) {
  const islandCount = await page.evaluate(() => {
    const regions = Array.from(document.querySelectorAll(".docs-example, .prop-playground-stage"));
    return Array.from(document.querySelectorAll("astro-island")).filter((island) =>
      regions.some((region) => region.contains(island) || island.contains(region)),
    ).length;
  });
  for (let index = 0; index < islandCount; index++) {
    const needsHydration = await page.evaluate((i) => {
      const regions = Array.from(document.querySelectorAll(".docs-example, .prop-playground-stage"));
      const islands = Array.from(document.querySelectorAll("astro-island")).filter((island) =>
        regions.some((region) => region.contains(island) || island.contains(region)),
      );
      const island = islands[i];
      if (!island?.hasAttribute("ssr")) return false;
      // Astro observes the island's children. React can emit an invisible
      // image preload before the rendered example, so find a real box.
      const target = Array.from(island.children).find((child) => child.getClientRects().length);
      target?.scrollIntoView({ block: "center" });
      return true;
    }, index);
    if (!needsHydration) continue;
    try {
      await page.waitForFunction(
        (i) => {
          const regions = Array.from(document.querySelectorAll(".docs-example, .prop-playground-stage"));
          const islands = Array.from(document.querySelectorAll("astro-island")).filter((island) =>
            regions.some((region) => region.contains(island) || island.contains(region)),
          );
          return !islands[i]?.hasAttribute("ssr");
        },
        index,
        { timeout: 15000 },
      );
    } catch {
      const url = await page.evaluate((i) => {
        const regions = Array.from(document.querySelectorAll(".docs-example, .prop-playground-stage"));
        const islands = Array.from(document.querySelectorAll("astro-island")).filter((island) =>
          regions.some((region) => region.contains(island) || island.contains(region)),
        );
        return islands[i]?.getAttribute("component-url") ?? `island ${i}`;
      }, index);
      throw new Error(`check-a11y: islands never hydrated: ${url}`);
    }
  }
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));
}

/**
 * Streaming demos fade new content in from opacity 0 (StreamingMarkdown
 * words, FileDiff/CodeBlock rows). Axe's color-contrast rule samples that
 * mid-fade state as a serious violation — flaky across engines and load.
 *
 * 1. Wait for auto-playing streams in `.docs-example` to finish (`aria-busy`
 *    / `data-streaming`). Playgrounds left permanently `streaming` to show
 *    the attribute are ignored.
 * 2. Clear page timers so looping demos (FileDiff, CodeBlock) don't restart
 *    a stream mid-scan.
 * 3. Wait for one-shot enter/fade animations to end. Infinite loops
 *    (progress shimmer) stay.
 */
async function waitForExamplesSettled(page) {
  await page.waitForFunction(
    () => {
      const examples = Array.from(document.querySelectorAll(".docs-example"));
      return !examples.some(
        (root) => root.querySelector('[aria-busy="true"]') || root.querySelector('[data-streaming="true"]'),
      );
    },
    null,
    { timeout: 20000 },
  );
  await page.evaluate(() => {
    const highest = window.setInterval(() => {}, 1e9);
    for (let i = 1; i <= highest; i++) {
      window.clearInterval(i);
      window.clearTimeout(i);
    }
  });
  await page.waitForFunction(
    () => {
      const roots = Array.from(document.querySelectorAll(".docs-example, .prop-playground-stage"));
      return roots.every((root) =>
        Array.from(root.querySelectorAll("*")).every((el) =>
          (el.getAnimations?.() ?? []).every((animation) => {
            const timing = animation.effect?.getTiming?.();
            if (timing && timing.iterations === Infinity) return true;
            return animation.playState !== "running";
          }),
        ),
      );
    },
    null,
    { timeout: 5000 },
  );
}

const SCHEMES = ["light", "dark"];
const failures = [];
let checked = 0;
for (const engine of engines) {
  const browser = await launchBrowser(engine);
  for (const scheme of SCHEMES) {
    const context = await browser.newContext({ colorScheme: scheme });
    await context.addInitScript(PIN_DATE);
    await context.addInitScript((s) => {
      try {
        localStorage.setItem("kernel:color-scheme", s);
      } catch {}
    }, scheme);
    const page = await context.newPage();
    for (const slug of slugs) {
      await page.goto(`${base}/components/${slug}/`, { waitUntil: "load" });
      await waitForHydration(page);
      const regions = await page.locator(".docs-example, .prop-playground-stage").count();
      if (regions === 0) continue;
      await waitForExamplesSettled(page);
      const results = await new AxeBuilder({ page })
        .include(".docs-example")
        .include(".prop-playground-stage")
        .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"])
        .analyze();
      checked++;
      for (const violation of results.violations) {
        const entry = { engine, slug, scheme, id: violation.id, impact: violation.impact, help: violation.help, nodes: violation.nodes.map((n) => n.target.join(" ")).slice(0, 3) };
        if (violation.impact === "serious" || violation.impact === "critical") failures.push(entry);
        else console.log(`  note  [${engine}] ${slug} (${scheme}) ${violation.id}: ${violation.help} — ${entry.nodes.join(", ")}`);
      }
    }
    await context.close();
  }
  await browser.close();
}
server.close();

if (failures.length) {
  console.error(`\ncheck-a11y: ${failures.length} serious/critical violation(s):\n`);
  for (const f of failures) console.error(`  ✗ [${f.engine}] ${f.slug} (${f.scheme}) [${f.impact}] ${f.id}: ${f.help}\n      ${f.nodes.join("\n      ")}`);
  process.exit(1);
}
console.log(`check-a11y: ${checked} page × scheme checks in ${engines.join(", ")}, no serious or critical axe violations.`);
