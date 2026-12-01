import { defineConfig, type OxlintConfig } from "oxlint";
import outtrue from "outtrue/configs/recommended.json" with { type: "json" };
import landmines from "@interfere/landmines/configs/recommended.json" with { type: "json" };
import { withBaseline } from "outtrue";
import outtrueBaseline from "./lint/outtrue-baseline.json" with { type: "json" };
import landminesAllowances from "./lint/landmines-allowances.json" with { type: "json" };

const landminesRules: OxlintConfig["rules"] = Object.fromEntries(
  Object.entries(landminesAllowances).map(([rule, allow]) => [rule, ["error", { allow }]]),
);

// Existing findings are recorded by rule and file. Lower the counts as fixes land.
export default defineConfig(
  withBaseline(
    {
      extends: [outtrue, landmines] as OxlintConfig["extends"],
      settings: {
        "design-system": {
          primitives: ["@kernelui-lib/react", "@kernelui-lib/elements"],
          alias: {},
        },
      },
      ignorePatterns: [
        "**/dist/**",
        "**/public/**",
        "**/fixtures/**",
        "**/*.generated.ts",
        "**/generated/**",
      ],
      rules: {
        ...landminesRules,
        // Unit tests may inject dependencies at their public boundaries.
        "landmines/no-test-doubles": "off",
        "design-system/one-way-imports": [
          "error",
          {
            layers: ["src/utils", "src/components"],
          },
        ],
        // Native semantic controls are part of the design system.
        "design-system/no-rebuilt-primitives": "off",
        "design-system/wrapped-libraries": "off",
      },
    },
    outtrueBaseline,
  ),
);
