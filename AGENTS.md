# Working in this repo

This is a monorepo for a component library built on real semantic HTML.
Read `README.md` for the project pitch. This file is operational
guidance for anyone (human or agent) making changes here.

## Release checklist for pull requests

Any PR that changes a publishable package under `packages/react`,
`packages/elements`, `packages/styles`, `packages/cli`, `packages/testing`,
`packages/eslint-plugin`, or `packages/agent` must include a
`.changeset/<descriptive-name>.md` file describing the affected package(s) and
the release level (`patch`, `minor`, or `major`). Run `bunx changeset` to create
it. Docs-only changes do not need a Changeset. A bump that only edits
`devDependencies` in those packages' `package.json` files does not need one
either: those dependencies are not part of the published tarball, and
`scripts/check-changeset.mjs` treats that diff as non-publishable. CI enforces
this rule; the only other exception is the Changesets-generated `Version Packages`
release PR.

When creating a PR, never leave the Changeset decision implicit: add the file
or explicitly confirm that the PR is docs-only/non-publishable. A merged PR
without a Changeset will not produce an npm or GitHub release.

For **consuming** the published packages, don't read this file — read
`packages/react/llms.txt` or `packages/elements/llms.txt` instead; they're
the API reference. This file is about *building* the library, not using it.

## The one rule that matters most: build every component twice

Every component ships in **both** `@kernelui-lib/react` (`packages/react/src/components/<Name>/`)
and `@kernelui-lib/elements` (`packages/elements/src/components/<Name>/`) — a
React version and a framework-free Custom Element version, with matching
visual design and equivalent props/attributes. Adding a component to only
one package is an incomplete PR, not a smaller one. Before considering any
new component done, grep both `packages/react/src/index.ts` and
`packages/elements/src/index.ts` for its export.

## Repo layout

- `packages/react` — `@kernelui-lib/react`. Each component: `<Name>.tsx` +
  `<Name>.module.css`, exported from `src/index.ts` in shipping order
  (not alphabetical — new exports go at the end, before the `polymorphic`
  utils export block).
- `packages/elements` — `@kernelui-lib/elements`. Each component: `<Name>.ts`
  (extends `KernelElement` from `../../base`, registers via
  `customElements.define`) + `<Name>.css`, exported from `src/index.ts`.
  CSS class names use `kernelClass("Name", "part")`, which produces the
  **exact same class names** React's CSS Modules compile to (see
  `packages/react/vite.config.ts`'s `generateScopedName`) — this is
  deliberate, so one set of component styles serves both packages.
- `packages/styles` — `@kernelui-lib/styles`. Design tokens
  (`tokens.css`) and reset (`reset.css`). Both packages' components read
  tokens from here; never hardcode a color/spacing/radius value in a
  component's own CSS.
- `apps/docs` — Astro docs site. Each component needs: an entry in
  `packages/registry` (re-exported by `apps/docs/src/data/components.ts`),
  a page at `src/pages/components/<slug>.astro`, and
  `src/components/demos/<Name>Demo.tsx` + `<Name>Playground.tsx`. Copy the
  structure of an existing page (`text-field.astro`/`scroll-area.astro` are
  good recent examples) rather than inventing a new layout.
- `packages/registry` — shared component catalog consumed by docs, CLI, and
  LLM asset generation. Run `bun run build` there after changing entries.
- `packages/cli` — `@kernelui-lib/cli`. Published integration CLI (`kernel init`,
  `kernel doctor`, `kernel docs`).
- `plugins/kernel-ui` + `.claude-plugin/marketplace.json` — the Claude Code
  plugin (skills + MCP server). Its `skills/` is a generated copy of
  `packages/*/skills`; edit the originals and run `bun run plugin:sync`
  (`bun run test:plugin` fails in CI when the copy is stale).
- `apps/docs/public/r/` — the shadcn registry, generated (and gitignored) by
  `apps/docs/scripts/generate-shadcn-registry.mjs` during the docs build;
  `bun run test:shadcn` validates it against shadcn's schemas.
- `packages/agent` — `@kernelui-lib/agent`. Framework-free agent bridge
  (snapshot from roles/names/states, `act()` through real DOM events,
  confirmation gates, WebMCP tools) plus a `./react` hook. Zero runtime
  deps; its component list is generated from `packages/registry` at build
  time. Guide: `apps/docs/src/pages/agent-bridge.astro`; browser check:
  `bun run test:agent-bridge` (after `bun run docs:build`).

## Conventions to match, not reinvent

- Controlled/uncontrolled state: `value`/`defaultValue`/`onValueChange`
  via `useControllableState` (`packages/react/src/utils/useControllableState.ts`).
- `label`/`hideLabel`/`description`/`errorMessage`/`invalid`/`disabled`
  scaffold for form fields — copy `TextField.tsx`'s structure.
  `hideLabel` visually hides the label via the shared `kernel-sr-only`
  utility class (`packages/styles/src/reset.css`) — never actually drop
  `label` from the DOM; an unlabeled input is an accessibility bug, not
  a simplified one.
- `className`/`wrapperClassName` + `resolveClassName`/`dataAttr`/`mergeRefs`
  from `packages/react/src/utils/polymorphic.ts`.
- **Built-in strings go through `labels`.** Never hard-code a new English
  string a consumer can't change. In React, add it to the component's
  exported `<Name>Labels` interface (each key's JSDoc states its default),
  merge `{ ...default<Name>Labels, ...labels }` once at the top, and accept
  `labels?: Partial<<Name>Labels>`; interpolated strings are functions
  (`removeTag: (tag) => string`). In the Custom Element, read it with
  `this.builtInLabel("key", "English default", { param })` (from
  `KernelElement`, which resolves the `labels` property, then a
  `label-<kebab-key>` attribute with `{param}` placeholders, then the
  default), list the `label-*` attribute in `observedAttributes`, and
  re-apply it in `applyLabels()`. Defaults must match between packages.
  Strings the consumer already passes (`label`, `placeholder`,
  `emptyMessage`) stay plain props.
- **Deprecating a prop or attribute.** Keep it working, give it a
  JSDoc `@deprecated` tag that names the replacement, and warn where it's read with `warnDeprecated(component,
  message)` from `utils/warnDeprecated.ts`: one `console.warn` per
  component + message per page, development only. In React, gate the call
  on `process.env.NODE_ENV !== "production" && prop !== undefined` so a
  consumer's production build drops it (see `Dialog`'s `className`); in a
  Custom Element just call it, since it checks `globalThis.KERNEL_DEV`, then
  `process.env.NODE_ENV`, and stays silent when neither is set (an unbundled
  CDN page). Don't read `import.meta.env` for this: the package's own Vite
  build bakes it. List the deprecation in the Changeset; removal waits for a
  major.
- Real elements over ARIA-only patterns wherever a native element exists.
  Every component's top JSDoc comment explains *why* it's built the way
  it is (which native element, which ARIA pattern, what tradeoff) — write
  one for every new component; this is a strict, load-bearing convention,
  not decoration (it's also what agents read via package `llms.txt` and the
  docs site's generated markdown mirrors).
- Icons are hand-authored inline `<svg>` with `stroke="currentColor"`
  (see `Toast.tsx`'s close icon or `Checkbox.tsx`'s checkmark) — no icon
  library dependency in either package.
- **Shape baseline — a radius is never picked on its own.** Every corner
  radius in the library has a padding it must be paired with, because
  `--kernel-radius-container`/`-sheet` are *derived from* the padding
  tokens (`radius-md + padding-*`), so the radius grows with a consumer's
  `--kernel-radius-base` while a hand-picked `var(--kernel-space-3)`
  doesn't. That's the drift: it looks fine at the default radius and reads
  as cramped text jammed into a giant curve at Round. The pairings, all
  three mandatory:

  | `border-radius` | padding it must use |
  | --- | --- |
  | `--kernel-radius-container` | `--kernel-padding-container-curve` |
  | `--kernel-radius-sheet` | `--kernel-padding-sheet-curve` |
  | `--kernel-radius-control` / `-md` / `-lg` | any `--kernel-space-*` |

  Only the third row is free, because those radii don't scale off a
  padding token. Concretely: if a rule sets
  `border-radius: var(--kernel-radius-container)`, every rule that pads
  *against that box's edge* — its own `padding`, a header bar inside it, a
  row's outermost cells — uses `--kernel-padding-container-curve`, not a
  raw space token. `CodeBlock`, `FileDiff`, `TodoList` and `Toast` are the
  worked examples.

  **A nested control needs clearance, not just padding.** A rounded thing
  inside a rounded thing only *reads* as nested when its inset is at least
  `outer radius − its own radius`. A pill button (≈15px radius at a 30px
  control height) inside `--kernel-radius-container` at Round needs ~20px,
  so 8px leaves it visibly colliding with the curve — which is exactly
  what shipped and had to be fixed. `--kernel-padding-container-curve`
  clears that bound at every rounding, so use it wherever a box **meets a
  corner**: both inline edges plus `block-start` for a header bar,
  `block-end` for the last row, all four for a scroll container. Interior
  edges (a header's underside against the content below it) stay tight —
  clearance is a corner problem, not a general "more padding" one. Check
  it by eye at Round, or measure: `inset >= outerRadius - innerRadius`.

  A text box is not a container: `Textarea` and `MessageBubble` read
  `--kernel-radius-md`/`-lg` deliberately, because at `-container` a
  two-line box rounds hard enough to read as an accidental pill. But a box
  that *holds* controls is a container however text-like it looks —
  `Composer` is on `-container` for exactly that reason, since its send
  button has to nest in its corner. If you want a real pill on one line
  and a large corner on many, the height is not knowable in CSS — use
  `utils/lineFit.ts`, which marks the element
  `data-lines="single" | "multi"` (see `MessageBubble`).
- **Pills are optical, not just rounded.** A pill's end caps eat into the
  space beside its text and leave an edge icon off-centre. Lopsided font
  metrics also make text sit low. `Badge.module.css` holds the full recipe;
  `Suggestion`, `TagInput`'s tags, `Button`, `Toggle` and `NavigationMenu`
  reuse it. Text fields on `--kernel-radius-control` (TextField, Select,
  Combobox, NumberField, TagInput's field, ColorPicker's hex field) add the
  same label edge to their text inset and their label offset; see
  `TextField.module.css`. In short:
  - The radius is `min(--kernel-radius-control, half the box height)`,
    never `--kernel-radius-full`, because 999px breaks the maths.
  - Inline padding adds the r² × (1 − π/4) / pill the corners cut away.
  - An edge icon is a `1lh` slot pulled in to `--pill-py` from the side,
    found via `pillIconAttrs()` / `syncPillIcons()`.
  - Capitals are centred by a `::before` baseline strut, not by the line
    box.

  A new pill-shaped component copies that block instead of picking
  padding by eye. Don't change its DOM to make the selectors work: CSS
  can't see text nodes, which is why the icon detection is JS.
- **Contrast is measured with APCA, with WCAG 2 as a floor.** APCA is
  the perceptual method proposed for WCAG 3. It catches dark-mode colours
  that WCAG 2's ratio overrates. Targets on the canvas and surface:
  - body text: Lc 75 and 4.5:1;
  - muted text: Lc 60 and 4.5:1;
  - focus rings and control borders: Lc 45 and 3:1. These are 1–2px lines,
    which APCA treats as fine detail.

  `bun run test:contrast` (`scripts/check-contrast.mjs`) checks every accent
  preset in both schemes. Add a rule there when you add a semantic colour
  token that carries meaning. A control whose border is its only outline
  (Checkbox, Radio) uses `--kernel-color-border-control`, not
  `-border-interactive`. Switch has no visible outline: its off track is
  a solid `--kernel-color-track` fill behind the thumb, with a transparent
  border kept for geometry and forced colours.
- **Anything you click needs `user-select: none`.** Triggers, summaries,
  menu items, tabs, chips, segment buttons, the lot — a double-click on a
  disclosure otherwise selects its label, which is never what the click
  was for, and a drag from a control selects text across the page. Pair it
  with `-webkit-user-select: none` for Safari. Same rule for gutters that
  aren't content: line numbers and diff markers are `user-select: none` so
  a copy contains code, not decoration. Tap flash and the iOS long-press
  callout are a reset concern, not a per-component one: `packages/styles`'
  reset kills `-webkit-tap-highlight-color` and sets `touch-action:
  manipulation` on `a`/`button`/`input`/`label`/`summary` and the widget
  roles, and `-webkit-touch-callout: none` on the clickable-chrome subset
  (not links — long-press to open in a new tab stays). Omitting `label`
  from that list is how a checkbox tap still flashes grey on iOS.
- **Focus rings read offset tokens.** `outline-offset` is
  `--kernel-focus-offset` (2px, the default),
  `--kernel-focus-offset-inset` (−2px, for rings that would be clipped or
  collide with a flush neighbour) or `--kernel-focus-offset-tight` (1px,
  for a ring that traces a text field's own border). `bun run test:css`
  rejects a length literal there; `0` is no offset and stays allowed.
- **Motion baseline** (tokens in `packages/styles/src/tokens.css`, craft
  bar from [transitions.dev](https://transitions.dev/) + Emil): enter with
  `--kernel-ease-overlay` / `--kernel-ease-out`, never `ease-in` on
  entrances; exit faster than enter (`--kernel-duration-exit` /
  `--kernel-duration-exit-fast`); never `scale(0)` — use
  `--kernel-scale-enter` / `--kernel-scale-exit`; origin-aware overlays
  via `--kernel-transform-origin`; CSS transitions (not keyframes) for
  reversible UI; enumerate transition properties. `popover="manual"`
  surfaces exit via `usePopoverExit` + `[data-closing]` *before*
  `hidePopover()`; `popover="auto"` exits rely on Chromium's `overlay`
  transition, with Safari guarded in `reset.css`. Prefer shared tokens
  over per-component duration/easing literals — this includes press
  feedback (`--kernel-scale-press`, 0.96 — don't hand-pick a value) and
  `filter: blur()` (`--kernel-blur-xs/sm/md` for content,
  `--kernel-blur-backdrop` for a scrim/glass surface behind it).
  `--kernel-ease-overshoot` is the one place a genuine overshoot
  (past 1, back to 1) is allowed — scoped to a one-shot, unclipped
  size/shape change (a morphing container, a badge pop), never to
  reversible overlay enter/exit; see its comment in `tokens.css` for
  why that's not the no-overshoot rule above contradicting itself.
  `--kernel-duration-stagger` + `--kernel-translate-enter` are for a
  staggered list/line entrance — multiply the duration by an index at
  the call site rather than hand-picking a delay per component.
- **Motion, continued.**
  - **Frequency decides whether something animates.** Anything opened
    from the keyboard or many times a day (CommandPalette, option
    highlight, typing, tab panel content) changes instantly.
    ContextMenu is the one deliberate exception: a short fade-and-pop open.
  - **Size decides the scale.** Large surfaces (Dialog, panels) enter from
    `--kernel-scale-enter-lg` (0.98); menus and popovers from
    `--kernel-scale-enter`.
  - **Sheets and side panels** travel on `--kernel-ease-drawer` over
    `--kernel-duration-sheet`, and leave on `--kernel-ease-drawer-exit`
    over `--kernel-duration-sheet-exit`. They slide and never fade (an
    opacity fade made the exit invisible), and their scrim runs on the
    same curve and duration, so the dim tracks the panel.
  - **Loops** use `--kernel-ease-loop` and `--kernel-duration-spin` /
    `-pulse` / `-shimmer`, never literal seconds. A loop that carries
    meaning (a busy spinner, indeterminate progress) is marked
    `data-kernel-motion="essential"`, so reduced motion slows it in the
    component's own block instead of the reset freezing it.
  - **Reduced motion is per component.** The reset no longer forces
    `transition-duration` (it outranked every component's gentler variant),
    so anything that moves needs its own `prefers-reduced-motion` block
    that swaps travel and scale for an opacity fade. Check the block's
    specificity covers the open state too: `.content` alone loses to
    `.content:popover-open`.
  - **Exits leave the way they came** (Toast drops back toward its edge),
    shorter than the entrance.
  - **Explicit `behavior: "smooth"`** in JS ignores the CSS preference, so
    check `prefersReducedMotion()` first.
- **No layout in a `:popover-open` rule.** The selector stops matching
  when the close starts, while the panel is still on screen. `display`
  survives (`allow-discrete`); `flex-direction`, `gap`, `padding` and
  the rest snap back and the panel re-lays-out mid-exit. Opacity, scale,
  translate and `transition` may stay, because reverting to the
  unconditional rule is the exit. `bun run test:popover` enforces it.

## Known gotchas (hit these once already; don't re-hit them)

- **The docs site consumes `dist/`, not `src/`.** After changing
  `packages/react` or `packages/elements`, run `bun run build` in that
  package *before* checking the docs site in a browser — the Astro dev
  server resolves `@kernelui-lib/react`/`@kernelui-lib/elements` through their
  built output, not live TypeScript source.
- **Custom props named `onError`/`onChange`/etc. collide with native
  `HTMLAttributes`.** If a component's props extend
  `InputHTMLAttributes<HTMLInputElement>` (or similar) and you add a prop
  called `onError`, `Omit` it from the extended interface explicitly —
  otherwise TypeScript unifies your custom callback's signature with the
  native DOM event handler's and fails to compile.
- **Don't call a state setter in a loop expecting it to accumulate.**
  `useControllableState`'s setter isn't a functional updater — calling it
  more than once synchronously in the same event handler (e.g. splitting
  pasted text into several committed values) means every call reads the
  same pre-update closure value, and only the last call's result sticks.
  Fold the whole batch into one local value first, then call the setter
  once (see `TagInput.tsx`'s `commitParts` for the fixed pattern, and
  its own comment for why the naive loop version was wrong).
- **Test with real computed styles, not raw screenshots or naive
  `document.activeElement`/DOM-property assumptions.** React's
  controlled-input value tracking means directly setting
  `input.value = x` from outside React (test scripts, browser eval) often
  doesn't trigger the component's own `onChange` — use the native
  property descriptor's setter (`Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(input, x)`)
  before dispatching a synthetic `input`/`change` event.

- **`:dir(rtl)` doesn't survive the build on its own.** Vite 8 minifies
  CSS with Lightning CSS, targeting Chrome 111. `:dir()` arrived in Chrome
  120, so it gets compiled into a list of `:lang(ar)`, `:lang(he)`…
  selectors. That only matches pages that declare an RTL language, not ones
  that set `dir="rtl"`. Prefer logical properties, which need no
  direction selector: Switch moves its thumb with `inset-inline-start`, not
  `translate`, for this reason. When a value really must flip, pair the
  selector: `.x:dir(rtl), :where([dir="rtl"]) .x`.

## Before calling a component done

- `bun run typecheck` in both `packages/react` and `packages/elements`.
- `bun run build` in both (docs won't see the change otherwise).
- `astro check` in `apps/docs` (`bun run typecheck` there).
- `bun run test:shape` (`scripts/check-shape-pairing.mjs`) — fails on any rule that adopts
  `--kernel-radius-container`/`-sheet` without its paired padding token,
  and on any `cursor: pointer` block with no `user-select: none`. Both are
  the mistakes the Shape and select-none rules above exist to stop, and
  both are invisible until someone switches the theme to Round or
  double-clicks a disclosure.
- `bun run test:contrast` (`scripts/check-contrast.mjs`) — APCA and WCAG 2
  targets for the semantic colour tokens, every preset, light and dark.
- `bun run test:popover` (`scripts/check-popover-open.mjs`) — fails when
  a `:popover-open` rule sets a layout property. That selector stops
  matching when the close starts, so the property snaps back while the
  panel is still on screen. Move it to the unconditional rule.
- `bun run test:css` (`scripts/check-css-conventions.mjs`) — fails on a
  physical direction (`left`, `margin-right`, a horizontal `translate`,
  `linear-gradient(to right …)`) with no `:dir(rtl)` + `[dir="rtl"]`
  counterpart, a black-alpha colour in a `:hover`/`:active` rule (use
  `--kernel-color-overlay-hover`), and a literal duration or easing in a
  `transition`/`animation` (use the `--kernel-duration-*`/`--kernel-ease-*`
  tokens; `--kernel-ease-fade` is the linear crossfade), and a length
  literal in `outline-offset` (use `--kernel-focus-offset`, `-inset` or
  `-tight`; `0` is no offset). Allowlist a real
  exception in or directly above the rule with
  `/* kernel-allow: <check> — reason */`.
- `bun run test:size` (`scripts/check-size.mjs`, after a build) — gzip and
  brotli size of each package's shipped entry files against
  `scripts/size-budgets.json`. If growth is intended, run
  `node scripts/check-size.mjs --update` and say why in the PR.

- `bun run test:parity` (`scripts/check-parity.mjs`) — fails when a
  registry entry's React export or custom element tag is missing from
  either package, or the two packages' component folders differ. CI runs
  it alongside `test:shape` and `test:svg`.
- `bun run test:lockstep` (`scripts/check-lockstep.mjs`) — fails when a
  shared engine copied into both packages (`sheetDrag`, `gesture`,
  `toastSwipe`, and the rest of the list in that script) differs once
  comments are stripped. A fix belongs in both files.
- `bun run test:a11y` (`scripts/check-a11y.mjs`) — axe-core in a real
  browser against every component's live docs examples, light and dark;
  fails on serious or critical violations. Needs a docs build first
  (`bun run docs:build`). A scrolling region needs `tabIndex={0}` (and a
  name if it's a `role="region"`); ARIA states go on the role that allows
  them (a calendar's `aria-selected` is on the gridcell, not its button).
- `bun run test:screenshots` (`scripts/screenshot-suite.mjs`) — screenshots
  every live docs example under light/Sharp, light/Round, dark/Round, RTL
  and a low-sitting font (`--list-variants`, `--variants=…`, slug filter
  like `test:a11y`). Run with `--update` before a visual change to save a
  baseline, then without it afterwards: it fails when a shot differs by
  more than 0.1% of pixels and writes `screenshots/report/index.html`.
  Baselines are per-machine and never committed. Needs a docs build.
- `bun run test:svg` (`scripts/check-svg-size.mjs`) — fails on any inline
  `<svg>` without `width`/`height` attributes. A `viewBox` alone renders at
  the browser's 300×150 default when component CSS is absent, so give every
  icon attributes equal to the size its CSS already sets.
- Actually open the docs page in a browser and interact with it — typecheck
  passing proves the types line up, not that the feature works. Switch the
  docs site's radius to **Round** while you're there: it's the setting that
  exposes a wrong radius/padding pairing immediately.

## Font distribution

Publishable packages must use system font stacks and contain no font assets or font-face declarations. KK Sans and KK Mono belong only to the commercial site in `apps/docs/src/assets/fonts`, with site-only declarations in `apps/docs/src/styles/fonts.css`. Font updates must not put brand fonts back into `packages/styles`. Run `bun run test:styles-package` before releasing changes to styles packaging.
