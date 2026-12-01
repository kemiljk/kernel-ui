import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { beforeAll, expect, it } from "vitest";

const require = createRequire(import.meta.url);
const oxlint = join(dirname(require.resolve("oxlint/package.json")), "bin", "oxlint");
const plugin = fileURLToPath(new URL("..", import.meta.url));

let result;

beforeAll(() => {
  const project = mkdtempSync(join(tmpdir(), "kernel-oxlint-"));

  try {
    const scope = join(project, "node_modules", "@kernelui-lib");
    mkdirSync(scope, { recursive: true });
    symlinkSync(plugin, join(scope, "eslint-plugin"), "junction");
    writeFileSync(join(project, "oxlint.config.mts"), `
      import kernel from "@kernelui-lib/eslint-plugin/oxlint";
      export default { extends: [kernel] };
    `);
    writeFileSync(join(project, "bad.tsx"), `
      import { Button as Action, TextField } from "@kernelui-lib/react";
      import { Button } from "@/components/ui/button";

      export const example = <>
        <Action leftIcon={null} variant="primry">Save</Action>
        <Action iconStart={<span />} />
        <Action varient="primary">Save</Action>
        <TextField placeholder="Email" />
        <div onClick={() => {}} style={{ color: "#ff0000" }}>Save</div>
        <Button>Save</Button>
      </>;
    `);
    writeFileSync(join(project, "good.tsx"), `
      import { Button as Action, TextField } from "@kernelui-lib/react";
      import { Button } from "another-library";

      export const example = <>
        <Action variant="primary">Save</Action>
        <Action aria-label="Save" iconStart={<span />} />
        <TextField label="Email" hideLabel />
        <Button leftIcon={null}>Save</Button>
      </>;
    `);

    result = spawnSync(process.execPath, [oxlint, "--format", "json", "bad.tsx", "good.tsx"], {
      cwd: project,
      encoding: "utf8",
    });
  } finally {
    rmSync(project, { recursive: true, force: true });
  }
});

it("runs all eight recommended Kernel rules from an Oxlint consumer config", () => {
  expect(result.error).toBeUndefined();
  expect(result.status, result.stderr).toBe(1);
  const { diagnostics } = JSON.parse(result.stdout);
  const kernelDiagnostics = diagnostics.filter(({ code }) => code.startsWith("kernel("));
  expect(kernelDiagnostics.map(({ filename }) => filename)).toEqual(Array(8).fill("bad.tsx"));
  expect(kernelDiagnostics.map(({ code, severity }) => [code, severity]).sort()).toEqual([
    ["kernel(field-requires-label)", "error"],
    ["kernel(icon-button-requires-label)", "error"],
    ["kernel(no-clickable-non-interactive)", "error"],
    ["kernel(no-foreign-props)", "error"],
    ["kernel(no-raw-colors)", "warning"],
    ["kernel(no-unknown-props)", "warning"],
    ["kernel(prefer-kernel-components)", "warning"],
    ["kernel(valid-prop-values)", "error"],
  ]);
});
