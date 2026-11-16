# CLAUDE.md: Blind Spot Atlas

**Read `README.md` → Status before starting any work.** Build one step at a time and wait for an OK between steps.

## Purpose
An experimental planetary observatory for LAS Foundation (Mozilla Foundation Fellowship 2027–28, Embedded track).
It brings open satellite and environmental data for one Berlin area together, shows each layer's resolution, gaps and biases, and lets people add typed annotations.
Core idea: most maps hide their gaps; this one shows them first.

## Stack
Vite 8 + React 19 + TypeScript 7 (strict) · TanStack Router (file-based) · MapLibre GL JS 6 + deck.gl 9.4 (`MapboxOverlay`, interleaved) · `@developmentseed/deck.gl-geotiff` for client-side COGs · Tailwind CSS v4 + shadcn/ui on Base UI (`base-nova`) · Zod · Zustand · Biome · Vitest + Testing Library · Playwright + axe-core · pnpm.
No Storybook or Ladle. No Three.js. No backend.

## Folders
- `src/app/`: `config.ts` (APP_NAME, DEMO_BBOX), `routes/` (file-based; `routeTree.gen.ts` is generated, don't edit), `shell/` (layout).
- `src/features/<feature>/`: `map`, `layers`, `data-cards`, `uncertainty`, `annotations`, `review`. Components, hooks, schemas and tests live together per feature.
- `src/design-system/tokens/tokens.css`: project tokens, including the uncertainty grammar. `src/design-system/components/ui/`: shadcn components (add with `pnpm dlx shadcn@latest add <name>`).
- `src/lib/`: small framework-free helpers. `src/test/`: test setup and helpers.
- `scripts/`: build-time data fetchers (run with `tsx`). `data/`: generated manifests (committed). `docs/`: decisions and screenshots. `e2e/`: Playwright.

## Coding rules
- Strict TypeScript. No `any` (Biome errors on it). No non-null `!` on external data; parse it with Zod.
- Every data card, annotation, manifest and URL search-param shape has a Zod schema; derive the types with `z.infer`.
- Styling uses design tokens only (Tailwind theme values or `var(--…)` from `tokens.css`). No raw hex or one-off colours.
- Descriptive variable names. Small components with a one-line doc comment.
- View state (bbox, zoom, active layers, toggles) lives in URL search params, validated with Zod. Transient UI state goes in Zustand.
- Every `localStorage` access is wrapped in try/catch. Secrets (`OPENAQ_API_KEY`) are only read in `scripts/`, never with a `VITE_` prefix.
- Lazy-load deck.gl and raster code (`import()`); the basemap paints first.
- Honesty: every factual claim in a data card has an entry in `sources`, or says `TODO: verify`. Seed annotations are labelled illustrative.

## Accessibility (WCAG 2.2 AA)
Full keyboard use of all panels. Visible focus. Map features are also reachable through a list view. Respect `prefers-reduced-motion`. Use patterns + labels, never colour alone. Light and dark themes both work. The e2e test fails on any axe violation.

## Skills to read first
- UI, layout, visual design → `frontend-design`, `web-design-guidelines`, `shadcn`
- React components, hooks, performance → `vercel-react-best-practices`
- Basemap, sources, styles, fonts, sprites → `maplibre-tile-sources`, `maplibre-source-wiring`, `maplibre-cartography`, `maplibre-fonts-glyphs`, `maplibre-sprites-icons`, `maplibre-pmtiles-patterns`, `maplibre-v6-migration`
- Interactive controls, forms, dialogs, focus → `fixing-accessibility`
- Design review passes (after Step 5 and before deploy), with Playwright screenshots:
  - Main pass: `web-design-guidelines`. Where its advice conflicts with `baseline-ui`, it wins.
  - Then `fixing-accessibility` on every changed component, `baseline-ui` as a secondary polish checklist, and `vercel-react-best-practices` for React code.
  - Project overrides for `baseline-ui`: `tracking-*` on headings is allowed (existing style); no `motion/react` (no new dependencies, use CSS / `tw-animate-css`).

## Commands
`pnpm dev` · `pnpm build` · `pnpm preview` · `pnpm analyze` (bundle report → `dist/bundle-stats.html`) · `pnpm lint` · `pnpm format` · `pnpm typecheck` · `pnpm test` · `pnpm test:e2e` · `pnpm data:fetch`

## Working style
- Small, reviewable steps. After each one, report what changed, how to see it and what's next, then commit and update README → Status.
- If a library or data source doesn't behave as expected (CORS, a COG that won't render), stop and propose the smallest alternative. Don't silently swap the architecture.
- Ask before adding dependencies, paid services, or anything that needs an account (the OpenAQ key is already approved).
