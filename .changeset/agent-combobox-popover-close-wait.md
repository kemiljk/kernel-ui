---
"@kernelui-lib/agent": patch
---

`act()`'s `select` (and `close`) on an ARIA combobox now waits for its popup to leave `:popover-open` (or leave the DOM, up to 3 seconds) when the combobox has already collapsed. Kernel's Combobox flips `aria-expanded` immediately and only calls `hidePopover()` after its exit transition, which on WebKit could land after `act()` had already taken its after-snapshot — the nightly agent-bridge check then failed with "listbox left open" even though the value had updated. Matches the existing wait for `<dialog>` close.
