import { components } from "@kernelui-lib/registry";

export { CATEGORIES, components } from "@kernelui-lib/registry";
export type { RegistryEntry } from "@kernelui-lib/registry";

// Project the registry at build time. Migration metadata stays on the server.
export const catalogue = components
  .filter(({ status }) => status === "available")
  .map(({ name, slug, element, category }) => ({ name, slug, element, category }));

export type CatalogueItem = (typeof catalogue)[number];
