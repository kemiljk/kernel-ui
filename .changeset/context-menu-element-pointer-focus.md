---
"@kernelui-lib/elements": patch
"@kernelui-lib/react": patch
---

`<kernel-context-menu>` opens from a pointer onto the menu itself, so no item is highlighted until the pointer or an arrow key arrives. The context-menu key still opens on the first item. The menu's exit scale now runs from `[data-closing]`, which the React menu already had. No behaviour change in the React component.
