# Blind Spot Atlas

**Most maps hide their gaps. This one shows them first.**

An experimental planetary observatory for one area of Berlin. It shows what satellites and sensors see, where they can't see, and how sure anyone can be.

- **Live demo:** _coming in Step 10_
- **Screenshots:** [map + legend + coverage outline](docs/screenshots/map-desktop.jpg) · [ResolutionGhost pixel grid](docs/screenshots/pixel-grid.jpg) · [mobile bottom sheet](docs/screenshots/mobile-bottom-sheet.jpg) · [dark mode](docs/screenshots/dark-mode.jpg)

---

## Why this exists

We increasingly understand and govern the planet through satellites, sensors and models. These systems decide what becomes visible, measurable and actionable. What they leave out stays invisible to decision-makers: small species, local knowledge, cloudy days, places no sensor covers.

[LAS Foundation](https://www.las-art.foundation/) asks for an interface that brings open environmental data together, shows the scales, resolutions, assumptions and uncertainties of each sensing system, and lets scientists, artists, ecologists and citizens annotate the data, flag blind spots and propose what should be observed differently. LAS's four open design questions:

1. How do you represent **absence and uncertainty**?
2. How do you **distinguish scientific data from interpretation, situated knowledge and speculation**?
3. How are **contributions reviewed**?
4. How is the shared space **governed and sustained**?

This demo answers 1 and 2 and sketches 3 and 4. Governance has to be co-designed with LAS's community, so the demo doesn't pretend to solve it.

It's a prototype for the **Mozilla Foundation Fellowship 2027–28, Embedded track with LAS Foundation (Berlin)**.

## What it does

Each problem below can be shown in under 30 seconds. _(Features land in Steps 2–8; see Status.)_

| Problem | How the demo shows it |
|---|---|
| Gaps look like empty land | The **Blind spots** toggle hatches cloud-masked pixels and unmonitored areas at once. |
| Resolution is invisible | Zoom into a tree-lined street: the Sentinel-2 10 m and Landsat 30 m pixel grids appear over the image. |
| Biodiversity data measures people, not nature | The GBIF density layer clusters along paths, and its data card explains observer bias. |
| Air-quality maps imply full coverage | OpenAQ stations are drawn with coverage radii, so the unmeasured space between them is obvious. |
| Opinion masquerades as data | Annotations are one of four types with distinct visual signatures. A speculation never looks like a measurement. |
| Who decides what's true? | A review queue shows proposals being contested and accepted, and states that the rules are open. |

## Approach

- **Honest layers.** Every layer has a data card: source, licence, sensor, resolution, revisit time, acquisition date, cloud cover, processing level, known biases, and what it cannot see. Every claim cites a source.
- **An uncertainty and absence grammar.** A small, reusable visual vocabulary built as design-system components:
  - `NoData`: a hatch, never blank.
  - `LowConfidence`: desaturation plus stipple.
  - `ResolutionGhost`: the pixel grid.
  - `CoverageEdge`: where a dataset stops.
  - `StaleData`: fades or is badged with its age.
- **Four annotation types, kept apart on purpose.** Mixing them is how opinion passes as data.

```mermaid
flowchart LR
  A[Annotation] --> M[Measurement<br/>needs method or source]
  A --> I[Interpretation<br/>needs the layers it reads]
  A --> S[Situated knowledge<br/>author's relationship to the place]
  A --> Q[Speculation<br/>a question or what-if]
```

- **Review as a sketch.** Annotations move through `proposed → under review → accepted / contested`. The demo hard-codes no governance model; the rules are meant to be co-designed with LAS's community.

## Data sources

_Verified and expanded as each layer is built (Steps 3–6). Claims marked `TODO: verify` are not yet checked._

| Source | What we use | Access | Update cadence | Licence / attribution | Known limitations |
|---|---|---|---|---|---|
| Copernicus Sentinel-2 L2A (Collection 1), via [Earth Search](https://earth-search.aws.element84.com/v1) (Element 84, AWS Open Data) | Red, green and blue bands (B04/B03/B02, 10 m) composited into true colour, and scene classification for cloud masks | STAC at build time → COGs streamed in the browser. MGRS tile 33UUU; 4 scenes picked from the last 12 months (most recent with ≤ 80% tile cloud, clearest, recent partly cloudy, and the clearest pair with a Landsat image taken within a day) | 176 passes of this tile over the demo area in the 12 months to 17 Nov 2026 (~every 2.1 days), counted once per pass by the build-time search | Contains modified Copernicus Sentinel data [year]. TODO: verify exact wording | Clouds block the view (median tile cloud cover 81% over that year); 10 m pixels merge small features. Scene cloud % is for the whole tile, not the demo area |
| USGS Landsat Collection 2 Level-2, via [Microsoft Planetary Computer](https://planetarycomputer.microsoft.com/dataset/landsat-c2-l2) | Red, green and blue surface-reflectance bands (SR_B4/B3/B2, 30 m) composited into true colour, and the QA band for cloud masks | STAC at build time → COGs in the browser with an anonymous SAS token (~45 min, refreshed before expiry). Tier 1 only; each Sentinel-2 scene is paired with its nearest Landsat pass (≤ 30 days) | 68 Tier 1 passes over the demo area in the same 12 months (four overlapping WRS path/rows) | Landsat data courtesy of the U.S. Geological Survey. TODO: verify wording | 30 m pixels (900 m²) merge small habitats. Earth Search's copy is in a requester-pays bucket the browser can't read, hence Planetary Computer |
| [GBIF](https://www.gbif.org/) occurrence density | Where biodiversity records exist | Maps API v2 vector tiles (MVT), live | Continuous | Records are CC0, CC BY or CC BY-NC per dataset. TODO: verify attribution format | Shows where people looked, not where species are |
| [OpenAQ](https://openaq.org/) v3 | Air-quality station locations and metadata | REST at build time (API key stays server-side) | Varies by provider | Varies by data provider. TODO: verify | Sparse stations. Our coverage radius is a visual assumption, not a sensor property |
| [OpenFreeMap](https://openfreemap.org/) basemap | Streets, labels | Keyless vector style | Weekly (TODO: verify) | © OpenMapTiles, © OpenStreetMap contributors (ODbL) | Basemap only |

## Architecture

```mermaid
flowchart LR
  subgraph Build time
    S1[scripts/ STAC search] --> D1[data/scenes.json]
    S2[scripts/ OpenAQ fetch] --> D2[data/openaq-stations.json]
  end
  subgraph Browser
    D1 & D2 --> APP[React app<br/>URL state + Zustand]
    APP --> ML[MapLibre basemap]
    APP --> DG[deck.gl overlay, interleaved]
    DG --> COG[COG layers<br/>Sentinel-2 / Landsat]
    DG --> MVT[GBIF MVT]
    DG --> PTS[OpenAQ points + radii]
    APP --> AS[(AnnotationStore<br/>localStorage + seed JSON)]
  end
  COG -. range requests .-> S3[(Public COG buckets)]
```

```
src/app/              config (APP_NAME, DEMO_BBOX), routes, shell
src/features/         map, layers, data-cards, uncertainty, annotations, review
src/design-system/    tokens/ (incl. uncertainty grammar), components/ui (shadcn on Base UI)
src/lib/              small helpers
scripts/              build-time data fetchers
data/                 generated manifests (committed)
docs/                 decisions and screenshots
e2e/                  Playwright smoke + axe checks
```

**Key decisions**
- **Client-side COGs, no tile server.** The browser reads only the bytes it needs through HTTP range requests. It's free to host and the data stays at its open source.
- **Build-time snapshots.** STAC results and OpenAQ stations are saved as JSON. The demo doesn't depend on live APIs, the OpenAQ key never reaches the browser, and data cards match what's on the map.
- **No backend yet.** Annotations sit behind an `AnnotationStore` interface backed by `localStorage` and seed JSON. A real backend replaces it by implementing the same interface (list, create, reply, contest, change status) over HTTP, with no UI changes.
- **Interleaved rendering.** deck.gl draws inside MapLibre's WebGL context, so data sits under basemap labels. `@deck.gl/mapbox@9.4.1` still reads `map.transform`, which MapLibre v6 removed, so it is patched with `pnpm patch` (`patches/@deck.gl__mapbox@9.4.1.patch`, applied by `pnpm install` everywhere, Netlify included). Remove the patch once deck.gl ships a fix; pnpm errors if the version changes and the patch no longer applies.
- **Curated scenes, shown as curated.** The scene picker shows why each scene was chosen and how many passes it was chosen from, because picking clear days silently is itself a bias.
- **shadcn/ui on Base UI.** Accessible primitives we own as code, themed with tokens.

## Tech stack

| | Version |
|---|---|
| Vite / React / TypeScript | 8.3 / 19.3 / 7.0 |
| TanStack Router | 1.170 |
| MapLibre GL JS / deck.gl | 6.18 / 9.4 (`@deck.gl/core`, `@deck.gl/mapbox`) |
| @developmentseed/deck.gl-geotiff | 0.10 (with `@deck.gl/layers`, `geo-layers`, `mesh-layers` 9.4) |
| Tailwind CSS / shadcn / Base UI | 4.3 / 4.23 / 1.9 |
| Zod / Zustand | 4.6 / 5.1 |
| Biome / Vitest / Playwright / axe-core | 2.6 / 5.1 / 1.65 / 4.14 |
| pnpm / Node | 10.33 / 24 LTS |

## Getting started

Prerequisites: Node 24 (`nvm use`), pnpm 10.

```bash
pnpm install
cp .env.example .env              # add OPENAQ_API_KEY (free); needed from Step 6
pnpm data:fetch                   # optional: re-pick scenes into data/scenes.json, then commit it
pnpm dev                          # http://localhost:5173
```

| Script | What it does |
|---|---|
| `pnpm dev` / `build` / `preview` | Dev server, production build, serve the build |
| `pnpm analyze` | Build with a bundle report at `dist/bundle-stats.html` |
| `pnpm lint` / `format` | Biome check / fix |
| `pnpm typecheck` | `tsc -b` |
| `pnpm test` | Vitest unit and component tests |
| `pnpm test:e2e` | Playwright smoke test with axe checks against the production build (first run: `pnpm exec playwright install chromium`) |
| `pnpm data:fetch` | Build-time data fetchers → `data/` |

## Quality

- **Accessibility:** WCAG 2.2 AA. Every panel is keyboard-usable, map features are also listed, focus is visible, reduced motion is respected, and nothing relies on colour alone. The e2e test fails on any axe violation.
- **Testing:** Vitest + Testing Library for logic and components; Playwright for the smoke test. CI runs lint, typecheck and tests on every push.
- **Performance budget:** first meaningful map render under 3 s on a mid-range laptop over 4G. deck.gl and raster code are lazy-loaded. Check with `pnpm analyze` and Chrome DevTools throttling.

## Status

- [x] **Step 1:** Starter repo: configs, skills, CLAUDE.md, README, app shell
- [x] **Step 2:** Basemap (OpenFreeMap Positron) + lazy deck.gl interleaved overlay + camera in URL (`lng`, `lat`, `zoom`), panning limited to the demo area; Netlify preview at https://blind-spot-atlas.netlify.app. Dark basemap waits for the Step 5 design pass.
- [x] **Step 3:** `pnpm data:fetch` picks 3 Sentinel-2 scenes into `data/scenes.json` (Zod-validated); Sentinel-2 true-colour COG layer under the labels; layer switch and scene cards in the panel, both in the URL (`sentinel2`, `scene`). OpenAQ fetch moved to Step 6.
- [x] **UI/UX pass 1 (16 Nov 2026):** Map chrome and honesty overlays, all token-driven: a collapsible legend control; the demo-area CoverageEdge outline (dashed); the Sentinel-2 ResolutionGhost pixel grid, shown exactly when the panel says you're past finest detail; a metric scale bar, a compact attribution control and a locator chip. Identity: satellite-teal brand tokens wired into `--primary`/`--ring`, hatched mark in a compact h-12 header, manual light/dark theme toggle (stored choice overrides the OS; map chrome re-themes with it). Layout: full-screen map with a draggable, snap-to-three bottom-sheet layer panel on phones (tablet and desktop keep the aside); About page drafted; Review hidden from nav until Step 8. Playwright gains mobile (`Pixel 7`) and tablet (`iPad Mini`) projects running the smoke and axe tests. Screenshots in `docs/screenshots/`.
- [x] **UI/UX pass 2 (panel IA, 17 Nov 2026):** the reusable layer-row pattern (`LayerRow`: title, source badge, visibility switch, expandable data card) and `LayerGroup` sections (today only "Imagery" — empty groups are never rendered); Sentinel-2 ships the first real data card, validated by `dataCardSchema` (every claim cites a numbered source or shows "TODO: verify") and rendered by the generic `DataCard`; its pass rate is measured from the manifest, not quoted; each scene card now explains its selection reason in one visible line. Expansion state lives in `layer-ui-store`. Landsat and later layers plug into the same row.
- [x] **Step 4a:** Sentinel-2 drawn from its B04/B03/B02 bands with `MultiCOGLayer` (rescale computed from each scene's STAC `raster:bands` scale/offset; display max 0.20 reflectance, matched to ESA's TCI look). Past finest detail (`isSensorPixelVisiblyEnlarged`, ~zoom 13.8) pixels switch to hard-edged squares via `resampling: "nearest"`, with no re-download; the legend entry and panel note use the same check, and the misaligned Web Mercator grid is off.
- [x] **Step 4b-1:** Landsat 8/9 as the 30 m comparison for Sentinel-2. `pnpm data:fetch` keeps Tier 1 passes covering the demo area (one per pass), pairs every Sentinel-2 scene with its nearest Landsat pass and adds the clearest same-day pair (2 May 2026, 14 min apart, both cloud-free) as a fourth scene; writes `data/landsat-scenes.json`. The browser fetches a Planetary Computer SAS token only when Landsat is chosen and refreshes it before expiry. One shared `useTrueColorLayer` draws either sensor, keeps the previous image until the next loads, and switches to hard-edged pixels via the same check (Landsat ~zoom 12.2). A two-option control "Sentinel-2 · 10 m | Landsat · 30 m" (URL `imagery`) flips the same view; legend, note and loading text follow the active sensor. Each scene card describes both halves of its pair (satellite, time or gap, pixel size, cloud) and marks the one on the map. Deduplicating passes corrected the Sentinel-2 count from 209 to 176.
- [ ] Step 4b-2: panel polish for the comparison (row title that names the active sensor), `buildLandsatDataCard`, and the Copernicus/USGS attribution wording verified to clear both licence "TODO: verify" badges.
- [ ] Step 5: Rest of the uncertainty grammar (NoData hatch over cloud-masked pixels, LowConfidence, StaleData) with legend entries; Blind spots toggle; ResolutionGhost grid aligned to each scene's real pixel boundaries (today it shows pixel size on a Web Mercator grid); tablet panel (iPad portrait gives the map only half the width: narrower or collapsible); reflow check at 320 px; design review #1. Legend, outline, bottom sheet and the phone/tablet test projects shipped in UI/UX pass 1.
- [ ] Step 6: GBIF density + OpenAQ stations with coverage radii + data cards
- [ ] Step 7: Typed annotations, AnnotationStore, seed data
- [ ] Step 8: Review queue, About/methodology page, attribution control
- [ ] Step 9: Accessibility, performance and final design review
- [ ] Step 10: Production deploy; live URL; final README pass

**Next:** Step 4.

## Roadmap (fellowship year)

- Co-design review and governance rules with LAS's community.
- A real backend and accounts behind `AnnotationStore`.
- More datasets and places, chosen with the community.
- Publish the uncertainty and absence components as a reusable package.

## Licence and credits

Code: MIT. Data remains under its original licences (see Data sources); attribution is shown in the app.
Built by Christian Otu.
