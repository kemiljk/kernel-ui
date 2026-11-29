---
"@kernelui-lib/react": patch
"@kernelui-lib/elements": patch
"@kernelui-lib/styles": minor
---

Fix a controlled `Popover` crashing on a real tap. `onOpenChange` fires from `beforetoggle`, while the browser is still showing the popover. A parent that set state there re-ran Popover's sync effect mid-show, and the `InvalidStateError` from `showPopover()` unmounted the whole tree. `ContextMenu` gets the same guard for a right-click while it's already open.

Sheets and side `Dialog` panels now slide without fading, in both directions:

- **Exit.** The panel used to go transparent on its first frame, so the slide was never seen. It now leaves over the new `--kernel-duration-sheet-exit` (280ms) on the new `--kernel-ease-drawer-exit` curve, instead of 150ms.
- **Scrim.** It follows the panel on the same curve and duration. On a `Sheet` it now fades in on open, where it used to appear at full strength on the first frame.

A bottom `Sheet` now carries a hidden `data-slot="sheet-edge"` strip in its own colour. Safari's floating toolbar (iOS 26 and later) tints the strip of screen beneath it with that colour, so the sheet runs under the toolbar instead of ending in a grey band. Override the colour with `--kernel-sheet-edge-color` if the sheet's surface isn't `--kernel-color-surface-raised`.

React `Button` now moves an `svg`/`img` passed as its first or last child into the icon slot. An icon component passed as a child, as in `<Button><MenuIcon /> Menu</Button>`, is laid out as a slot too. Before, it sat inside the label and pushed the text off centre.
