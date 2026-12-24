# calendar-tsx

> [!WARNING]
> **Experimental.** The API can change or be removed in any release, without notice.

A headless, framework-agnostic calendar library on [TanStack Store](https://tanstack.com/store) and
[Temporal](https://tc39.es/proposal-temporal/docs/). The core computes a render-ready view model for day grids, time
grids, lists and resource timelines; the React and Solid bindings render it as unstyled, composable parts.

| Package                                   | Description                                         |
| ----------------------------------------- | --------------------------------------------------- |
| [`@calendar-tsx/core`](packages/core)     | Framework-agnostic engine with native recurrence    |
| [`@calendar-tsx/react`](packages/react)   | React bindings                                      |
| [`@calendar-tsx/solid`](packages/solid)   | Solid bindings                                      |
| [`@calendar-tsx/rrule`](packages/rrule)   | Optional recurrence powered by rrule-temporal       |
| [`@calendar-tsx/themes`](packages/themes) | Stylesheets: a positioning base and optional themes |

## Documentation

- [Documentation site](apps/docs): usage, one root per framework (`pnpm --filter @calendar-tsx/docs run dev`).
- [Design spec](docs/design.md): requirements and the decision log (`D1`…).
- [Releases](docs/releases.md): changesets and the release workflow.
- [Storybook](apps/storybook/readme.md): example catalog and screenshot tests.

### Hosting the documentation

The docs run on the `calendar-tsx-docs` Cloudflare Worker at
<https://calendar-tsx.frantss.uy>. `apps/docs/cloudflare.config.ts` declares the custom domain only in
production mode and keeps `workers.dev` enabled. The docs tooling requires Node.js
`^22.23.0 || ^24.22.0 || ^26.12.0` for the pinned `cf` CLI. This requirement applies only to
`apps/docs`, not the published calendar packages.

From the repository root:

```bash
pnpm install
pnpm --filter '@calendar-tsx/docs^...' run build
pnpm --filter @calendar-tsx/docs run dev
```

Build and preview the production bundle locally:

```bash
pnpm --filter @calendar-tsx/docs run build
pnpm --filter @calendar-tsx/docs run preview
```

The Cloudflare Vite plugin runs TanStack Start's server entrypoint in Workers, alongside the client
assets. Deployable Build Output is in `apps/docs/.cloudflare/output/v0/`; `.output/server/index.mjs`
from the former Nitro/Node deployment is not used. Prerendering still crawls the docs and explicitly
includes `/playground/preview`, which is otherwise reachable only through an iframe. Search,
server functions, Markdown negotiation, LLM text routes, and OG images retain their server handlers.
Docs requests reach the Worker before prerendered HTML so `Accept: text/markdown` still works.
Missing routes use TanStack's 404 response rather than an SPA fallback.

The pinned `takumi-js` package selects its WebAssembly backend under the `workerd` export condition,
including a bundled WASM module for OG rendering. Workers do not load its native Node addon.
Do not override the Worker environment's resolve conditions with Node-only conditions.
The workspace permits the `workerd` install script needed for local development and preview.

After signing in with `pnpm --filter @calendar-tsx/docs exec cf auth login`, or supplying
`CLOUDFLARE_API_TOKEN`, deploy the production build:

```bash
pnpm --filter @calendar-tsx/docs exec vp build --mode production
pnpm --filter @calendar-tsx/docs exec cf deploy --dry-run --prebuilt --mode production
pnpm --filter @calendar-tsx/docs exec cf deploy --prebuilt --mode production
```

The dry run validates the existing build without uploading; the deployment uploads that same output.
`pnpm --filter @calendar-tsx/docs run deploy` builds and deploys production in one command.
Build explicit modes with `vp build`, then pass the same mode to `cf deploy --prebuilt`.
The pinned CLI cannot forward `--mode` to its detected VitePlus build command.

For the initial `workers.dev` deployment without attaching the production domain:

```bash
pnpm --filter @calendar-tsx/docs exec vp build --mode migration
pnpm --filter @calendar-tsx/docs exec cf deploy --prebuilt --mode migration
```

For an isolated remote preview without changing production routing, use
`pnpm --filter @calendar-tsx/docs exec cf previews deploy`.
Before changing DNS, check root and nested docs, search results, React and Solid examples,
the playground's iframe and controls, Markdown/LLM responses, OG images, static assets, and unknown
page/API 404s against the preview.

## Development

```bash
pnpm install
pnpm run build
pnpm run check:all
pnpm run test
```
