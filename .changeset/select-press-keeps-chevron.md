---
"@kernelui-lib/react": patch
"@kernelui-lib/elements": patch
---

Select's chevron now stays visible while the control is pressed. The press scale moved from the `<select>` to the control wrapper: a transform on the select established a stacking context that painted its background and border above the sibling chevron, hiding the icon for the duration of the press. The wrapper scales the field and the chevron together, including under `prefers-reduced-motion`.
