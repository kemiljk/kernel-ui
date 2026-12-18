# Kernel docs on Cloudflare

The production site is built from the same static output as the Vercel fallback.
The Cloudflare step generates extensionless aliases and response headers in
`dist` after Astro has written Markdown, registries, and skill manifests.

## Routing

The zone owns these routes. Routine deployments only need Workers Scripts Edit
in the hosting account. They leave DNS, routes, and certificates alone.

| Pattern | Worker |
| --- | --- |
| `https://www.kernelui.com/*` | `kernel-ui-docs` |
| `http://www.kernelui.com/*` | `kernel-ui-apex` |
| `kernelui.com/*` | `kernel-ui-apex` |

Both explicit hostnames are proxied. The wildcard stays DNS only. The redirect
uses an absolute HTTPS destination and preserves the request path and query.

## Deploy

Pull requests verify the generated output and canonical redirects. Deploy
from a clean checkout of the verified main commit with Node 24 and Bun 1.3.13.
Run these commands from the repository root with Wrangler signed in to the
hosting account. The Vercel integration updates the fallback independently.

```sh
bun install --frozen-lockfile
bun run --filter '@kernelui-lib/*' build
bun run --cwd apps/docs build
node apps/docs/cloudflare/prepare.mjs
npx --yes wrangler@4.176.0 deploy --config apps/docs/cloudflare/wrangler.jsonc
npx --yes wrangler@4.176.0 deploy --config apps/docs/cloudflare/apex.jsonc
```

Check both variants of `/components/select/`, its Markdown, `/registry.json`,
`/.well-known/agent-skills/index.json`, and a missing page. Confirm that
`http://kernelui.com/components/select/?source=test` redirects directly to
`https://www.kernelui.com/components/select/?source=test` with status 308.

## Recovery

Roll back the affected Worker to its last known good deployment in Cloudflare.
For a hosting outage, first verify both Vercel aliases and HTTPS against their
recorded targets, then set the explicit apex and www records to DNS only.
Keep the zone delegated to Cloudflare. Re-enable proxying after checking the
routes and certificate. Do not change the wildcard or the CAA records.
