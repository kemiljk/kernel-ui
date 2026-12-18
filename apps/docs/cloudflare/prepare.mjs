// Run after the standard docs build, only for Cloudflare. Vercel keeps vercel.json.
import { access, readdir, writeFile } from "node:fs/promises";
import { join } from "node:path";

const dist = join(import.meta.dirname, "../dist");
for (const file of [
  "404.html",
  "llms.txt",
  "llms-full.txt",
  "api.json",
  "registry.json",
  "r/dialog.json",
  ".well-known/agent-skills/index.json",
  ".well-known/skills/index.json",
]) {
  await access(join(dist, file));
}

// Keep the existing 200 responses on both /components/button and /components/button/.
// Generate only exact page aliases, so routes backed by files are left alone.
const files = (await readdir(dist, { recursive: true })).sort();
const routes = files.filter((name) => name.endsWith("/index.html")).map((name) => {
  const url = "/" + name.slice(0, -"/index.html".length).replaceAll("\\", "/");
  return `${url} ${url}/ 200`;
});
await writeFile(join(dist, "_redirects"), routes.join("\n") + "\n");
await writeFile(join(dist, "_headers"), `/*
  Access-Control-Allow-Origin: *
/*.md
  Content-Type: text/markdown; charset=utf-8
/llms.txt
  Content-Type: text/plain; charset=utf-8
/llms-full.txt
  Content-Type: text/plain; charset=utf-8
/_astro/*
  Cache-Control: public, max-age=31536000, immutable
`);
console.log(`Prepared ${routes.length} extensionless page aliases.`);
