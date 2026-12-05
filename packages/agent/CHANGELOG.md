# @kernelui-lib/agent

## 0.1.2

### Patch Changes

- e8bc5df: `act()`'s `select` (and `close`) on an ARIA combobox now waits for its popup to leave `:popover-open` (or leave the DOM, up to 3 seconds) when the combobox has already collapsed. Kernel's Combobox flips `aria-expanded` immediately and only calls `hidePopover()` after its exit transition, which on WebKit could land after `act()` had already taken its after-snapshot — the nightly agent-bridge check then failed with "listbox left open" even though the value had updated. Matches the existing wait for `<dialog>` close.

## 0.1.1

### Patch Changes

- 5b2e04a: `act()`'s `close` step on a `<dialog>` now waits for the dialog to actually close (its `open` attribute gone or its `close` event, up to 3 seconds) instead of returning as soon as the close button was pressed. Kernel's Dialog holds the native `close()` until its exit transition ends, which on a slow machine could land after `act()` had already taken its after-snapshot, so the step reported success with an empty diff. A close the page cancels now fails the step ("the dialog stayed open") rather than reporting success.

## 0.1.0

### Minor Changes

- 0744ef8: New package `@kernelui-lib/agent`: an agent bridge that lets an in-page AI agent read and use your UI through its real semantics. `createAgentBridge()` returns `snapshot()` (roles, accessible names, values, states and stable refs, with password and card fields redacted), `act()` (press, type, select, check, open, close, submit, setValue for sliders and number or date fields, key for single keypresses… through real DOM events, with confirmation for risky steps; open shadow roots are traversed as part of the page), `query()`, `observe()`/`settle()`, and `registerTools()` for the experimental WebMCP API. Includes a `useAgentBridge` React hook at `@kernelui-lib/agent/react`. The `kernel-ui` skill now points to it.

### Patch Changes

- 7468dfd: Build scripts only, with no runtime change: these packages build the shared registry through `packages/registry/scripts/build-once.mjs`, so parallel builds no longer overwrite each other's output.
