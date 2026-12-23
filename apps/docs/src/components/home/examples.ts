import type { RegistryEntry } from "../../data/components";
import { SITE_URL } from "../../lib/site";
import { RADII, type AccentName, type RadiusOption } from "../../lib/theme";

export type Entry = Pick<
  RegistryEntry,
  "name" | "slug" | "element" | "category" | "summary" | "reactExports" | "elementTag"
>;
export type Settings = {
  width: number;
  rotating: boolean;
  reversed: boolean;
  centre: boolean;
  accent: AccentName;
  shape: RadiusOption;
  native: boolean;
};
export type Platform = "react" | "web";
export type View = Platform | "agent" | "html";

export const defaults: Settings = {
  width: 60,
  rotating: false,
  reversed: false,
  centre: true,
  accent: "amber",
  shape: RADII.find((r) => r.name === "Round")!,
  native: false,
};

export function examples(entry: Entry, settings: Settings, platform: Platform) {
  const { width, rotating, reversed, centre, shape, accent, native } = settings;
  const options = RADII.map((r) => "  <option>" + r.name + "</option>").join("\n");
  const selected = options.replace("<option>" + shape.name, "<option selected>" + shape.name);
  const range = 'min="20" max="90" value="' + width + '"';
  const props = "min={20} max={90} defaultValue={" + width + "}";
  // Minimal semantic equivalents. The framework examples include behaviour
  // (e.g. switch activation) that plain HTML alone does not implement.
  const samples: Record<string, [string, string, string]> = {
    slider: [
      `<label>\n  Petal width\n  <input type="range" ${range}>\n</label>`,
      `<Slider label="Petal width" ${props} showValue />`,
      `<kernel-slider label="Petal width" ${range} show-value></kernel-slider>`,
    ],
    switch: [
      `<button type="button" role="switch" aria-checked="${rotating}">Rotate</button>`,
      `<Switch${rotating ? " defaultChecked" : ""}>Rotate</Switch>`,
      `<kernel-switch${rotating ? " checked" : ""}>Rotate</kernel-switch>`,
    ],
    button: [
      '<button type="button">Reset</button>',
      '<Button type="button" variant="primary">Reset</Button>',
      '<kernel-button type="button" variant="primary">Reset</kernel-button>',
    ],
    select: [
      `<label>Shape\n<select>\n${selected}\n</select>\n</label>`,
      `<Select label="Shape" hideLabel defaultValue="${shape.name}">\n${options}\n</Select>`,
      `<kernel-select label="Shape" hide-label value="${shape.name}">\n${options}\n</kernel-select>`,
    ],
    checkbox: [
      `<label><input type="checkbox"${centre ? " checked" : ""}> Show centre</label>`,
      `<Checkbox${centre ? " defaultChecked" : ""}>Show centre</Checkbox>`,
      `<kernel-checkbox${centre ? " checked" : ""}>Show centre</kernel-checkbox>`,
    ],
    "number-field": [
      `<label>Petal width <input type="number" ${range}></label>`,
      `<NumberField label="Petal width" hideLabel ${props} />`,
      `<kernel-number-field label="Petal width" hide-label ${range}></kernel-number-field>`,
    ],
    toggle: [
      `<button type="button" aria-pressed="${reversed}">Reverse</button>`,
      `<Toggle size="sm"${reversed ? " defaultPressed" : ""}>Reverse</Toggle>`,
      `<kernel-toggle size="sm"${reversed ? " pressed" : ""}>Reverse</kernel-toggle>`,
    ],
    progress: [
      `<progress aria-label="Petal width" max="90" value="${width}"></progress>`,
      `<Progress label="Petal width" max={90} value={${width}} />`,
      `<kernel-progress label="Petal width" max="90" value="${width}"></kernel-progress>`,
    ],
  };
  const sample = samples[entry.slug];
  const react = platform === "react";
  const statement = react
    ? `import { ${entry.reactExports.join(", ")} } from "@kernelui-lib/react";`
    : 'import "@kernelui-lib/elements";';
  const code = !sample
    ? statement
    : react
      ? `${statement}\n\n${sample[1]}`
      : `<script type="module">\n  ${statement}\n</script>\n\n${sample[2]}`;
  const radius = Object.entries({
    base: shape.value,
    control: shape.control,
    container: shape.container,
    sheet: shape.sheet,
  })
    .filter(([, v]) => v)
    .map(([key, v]) => `--kernel-radius-${key}: ${v};`)
    .join(" ");
  const prompt = [
    `Implement ${entry.name} with Kernel UI ${react ? "for React" : "Web Components"}. Read ${SITE_URL}/components/${entry.slug}/ and check the existing setup first.`,
    `Preserve the underlying ${entry.element} behaviour, accessible name, focus, and keyboard support.`,
    native
      ? "Use the unstyled component without the Kernel component stylesheet."
      : `Use @kernelui-lib/styles, @kernelui-lib/${react ? "react" : "elements"}/styles.css and @kernelui-lib/styles/themes/${accent}.css. Set data-kernel-accent="${accent}" on the root. ${shape.name} shape. ${radius}`,
    "Adapt the example to the project’s content and connect it to the real action. Test with keyboard and touch.",
    code,
  ].join("\n\n");
  return { html: sample?.[0], code, prompt };
}
