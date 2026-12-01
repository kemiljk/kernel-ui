import plugin from "./index.js";

export default {
  jsPlugins: [{ name: "kernel", specifier: "@kernelui-lib/eslint-plugin" }],
  rules: plugin.configs.recommended.rules,
};
