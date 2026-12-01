---
"@kernelui-lib/react": patch
"@kernelui-lib/elements": patch
---

DatePicker and DateRangePicker outside-month day numbers no longer stack `opacity: 0.4` on `--kernel-color-text-muted`. The muted token already meets WCAG AA 4.5:1; the extra opacity dropped effective contrast and failed axe whenever a month's first row showed adjacent-month days (for example December 2026).
