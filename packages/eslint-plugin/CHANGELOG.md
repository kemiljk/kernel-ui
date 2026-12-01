# @kernelui-lib/eslint-plugin

## 0.2.0

### Minor Changes

- 3af179b: Use Kernel's recommended rules in Oxlint by extending `@kernelui-lib/eslint-plugin/oxlint`. Both linters share the same eight rules and severities. Projects that use Oxlint can install the package without installing ESLint.

## 0.1.0

### Minor Changes

- c79e491: New package: ESLint rules for Kernel UI. `kernel.configs.recommended` catches foreign props, invalid values, missing field labels, unlabelled icon-only buttons, clickable non-controls, unknown props, raw colours and replaceable shadcn/Radix imports. Every message names the fix.
