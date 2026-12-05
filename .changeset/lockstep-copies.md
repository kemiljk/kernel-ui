---
"@kernelui-lib/react": patch
"@kernelui-lib/elements": patch
---

No behaviour change. Comments that asked readers to keep the duplicated engines (`sheetDrag`, `gesture`, `focusReturn`, and the rest) "in lockstep" are gone; `scripts/check-lockstep.mjs` compares the copies instead.
