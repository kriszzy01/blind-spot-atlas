# Blind Spot Atlas

**Most maps hide their gaps. This one shows them first.**

An experimental planetary observatory for one area of Berlin. It shows what satellites and sensors see, where they can't see, and how sure anyone can be.

- **Live demo:** _coming in Step 10_
- **Screenshots:** [map, legend, notes and study area](docs/screenshots/map-desktop.jpg) · [gaps in a cloudy scene, dark mode](docs/screenshots/dark-mode.jpg) · [enlarged 10 m pixels](docs/screenshots/enlarged-pixels.jpg) · [a note's popup and its highlighted row](docs/screenshots/notes.jpg) · [mobile bottom sheet](docs/screenshots/mobile-bottom-sheet.jpg)

---

## Why this exists

We increasingly understand and govern the planet through satellites, sensors and models. These systems decide what becomes visible, measurable and actionable. What they leave out stays invisible to decision-makers: small species, local knowledge, cloudy days, places no sensor covers.

[LAS Foundation](https://www.las-art.foundation/) asks for an interface that brings open environmental data together, shows the scales, resolutions, assumptions and uncertainties of each sensing system, and lets scientists, artists, ecologists and citizens annotate the data, flag blind spots and propose what should be observed differently. LAS's four open design questions:

1. How do you represent **absence and uncertainty**?
2. How do you **distinguish scientific data from interpretation, situated knowledge and speculation**?
3. How are **contributions reviewed**?
4. How is the shared space **governed and sustained**?

This demo answers 1 and 2 and sketches 3 and 4. Governance has to be co-designed with LAS's community, so the demo doesn't pretend to solve it.

**In one line:** an honest map that shows what our sensors see and what they miss, at what resolution and with what assumptions, and lets people add what they know, clearly labelled. The gaps are the point: missing data must never look like empty land. The vision is the planet; this demo works one ~4 × 3 km area of Berlin (Tempelhofer Feld) in depth.

It's a prototype for the **Mozilla Foundation Fellowship 2027–28, Embedded track with LAS Foundation (Berlin)**.

## What it does

Each problem below can be shown in under 30 seconds. _(Features land in Steps 2–8; see Status.)_

| Problem | How the demo shows it |
|---|---|
| Gaps look like empty land | The **Blind spots** view hatches cloud and cloud shadow (read from each scene's own classification band), areas outside the study area, and places people have flagged as blind spots. |
| Resolution is invisible | Zoom into Tempelhofer Feld past a sensor's finest detail and its pixels turn into hard-edged squares; flip the same view between Sentinel-2 (10 m) and Landsat (30 m) to watch paths disappear. |
| Biodiversity data measures people, not nature | The GBIF density layer clusters along paths, and its data card explains observer bias. |
| Air-quality maps imply full coverage | OpenAQ stations are drawn with coverage radii, so the unmeasured space between them is obvious. |
| Opinion masquerades as data | Annotations are one of four types with distinct visual signatures. A speculation never looks like a measurement. |
| Who decides what's true? | A review queue shows proposals being contested and accepted, and states that the rules are open. |

## Approach

- **Honest layers.** Every layer has a data card: source, licence, sensor, resolution, revisit time, acquisition date, cloud cover, processing level, known biases, and what it cannot see. Every claim cites a source.
- **An uncertainty and absence grammar.** A small, reusable visual vocabulary built as design-system components:
  - `NoData`: a hatch, never blank.
  - `LowConfidence`: desaturation plus stipple.
  - `ResolutionGhost`: the real pixels, shown as hard-edged squares once they're visibly enlarged.
  - `CoverageEdge`: where a dataset stops.
  - `StaleData`: fades or is badged with its age.
- **Kinds of blind spot, named separately**, because each is shown differently:
  - *Not observed*: cloud and cloud shadow, masked per scene (`NoData`).
  - *Too coarse*: smaller than a pixel (`ResolutionGhost`, the 10 m vs 30 m flip).
  - *Out of range*: outside the study area or a dataset's footprint (`CoverageEdge`).
  - *Too infrequent*: between passes (`StaleData`).
  - *Not measured at all*: things no layer senses, such as brief ground-level flooding. People's flags mostly fill this kind.
- **Four annotation types, kept apart on purpose.** Mixing them is how opinion passes as data. Adding a note: mark a point or area (or, from the keyboard, the map centre), **pick the type first**, and the form adapts to it. The note remembers the view it was made in (camera, sensor and scene from the URL) *and* the data version (scene id and the manifest's `generatedAt`), so it still points at the exact image after scenes are re-picked. A **"this is a blind spot"** flag adds the note to the Blind spots view, where it keeps its type's visual signature: a resident's "this corner floods every spring" appears as local knowledge, never as measured absence.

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
| Copernicus Sentinel-2 L2A (Collection 1), via [Earth Search](https://earth-search.aws.element84.com/v1) (Element 84, AWS Open Data) | Red, green and blue bands (B04/B03/B02, 10 m) composited into true colour; the scene classification band (SCL, 20 m) read at build time for cloud and cloud-shadow masks and cloud % over the demo area (Step 5a) | STAC at build time → COGs streamed in the browser. MGRS tile 33UUU; scenes picked from the last 12 months by cloud over the demo area (most recent with ≤ 80% cloud here, clearest, recent partly cloudy, and the clearest pair with a Landsat image taken within a day; a scene can fill two roles) | 176 passes of this tile over the demo area in the 12 months to 17 Nov 2026 (~every 2.1 days), counted once per pass by the build-time search | “Contains modified Copernicus Sentinel data [Year]” ([Copernicus legal notice](https://sentinels.copernicus.eu/documents/247904/690755/Sentinel_Data_Legal_Notice); [Year] read as the acquisition year) | Clouds block the view. Over an area this small cloud is close to all or nothing: the median pass had 98% cloud over the demo area, against 80% for the whole tile. 10 m pixels merge small features. SCL class meanings per [SentiWiki](https://sentiwiki.copernicus.eu/web/s2-processing) (0 no data, 1 saturated or defective, 3 cloud shadow, 8 cloud medium probability, 9 cloud high probability, 10 thin cirrus) |
| USGS Landsat Collection 2 Level-2, via [Microsoft Planetary Computer](https://planetarycomputer.microsoft.com/dataset/landsat-c2-l2) | Red, green and blue surface-reflectance bands (SR_B4/B3/B2, 30 m) composited into true colour; the pixel quality band (QA_PIXEL) read at build time for cloud and cloud-shadow masks over the demo area (bits per [USGS](https://www.usgs.gov/landsat-missions/landsat-collection-2-quality-assessment-bands): 0 fill, 1 dilated cloud, 2 high-confidence cirrus, 3 high-confidence cloud, 4 high-confidence cloud shadow) | STAC at build time → COGs in the browser with an anonymous SAS token (~45 min, refreshed before expiry). Tier 1 only; each Sentinel-2 scene is paired with its nearest Landsat pass (≤ 30 days) | 68 Tier 1 passes over the demo area in the same 12 months (four overlapping WRS path/rows) | Public domain; credit “Landsat-N image courtesy of the U.S. Geological Survey” ([USGS data citation](https://www.usgs.gov/centers/eros/data-citation)) | 30 m pixels (900 m²) merge small habitats. The mask marks only high-confidence cloud, so Landsat's gaps are undercounted here compared with Sentinel-2 (medium-confidence bits 8–9 are a follow-up after Step 7). Earth Search's copy is in a requester-pays bucket the browser can't read, hence Planetary Computer |
| [GBIF](https://www.gbif.org/) occurrences | Human observations in the demo area (with coordinates, no geospatial issue) from 15 days either side of each image, counted into 100 m squares, with counts by dataset, licence and location precision | Occurrence search at build time (`pnpm data:gbif`, no key) → `data/gbif-records.json` | Snapshot per build; records keep arriving after the fact (2,901 observations here so far in 2026 against 13,461 for 2025) | Per record: CC0, CC BY 4.0 or CC BY-NC 4.0 (most records here are CC BY-NC). Credited as "GBIF.org (accessed [date])" plus each main dataset's default citation from its GBIF page. **GBIF's citation guidelines tie DOIs to downloads and say nothing explicit about API or map use, so this is our reading of them; we'll confirm with GBIF** | Shows where people looked, not where species are ([Hughes et al. 2021](https://doi.org/10.1111/ecog.05926)). Berlin's street and park tree register (35,622 records here) is left out: it inventories planted trees, not where people looked. Many records state no or a wide location uncertainty |
| [OpenAQ](https://openaq.org/) v3 | Fixed air-quality stations within 2 km of the demo area that reported in the last 12 months, with what each measures (pollutants only) and its licences | `GET /v3/locations?bbox=` at build time (`pnpm data:openaq`, API key in `.env`, never in the browser) → `data/openaq-stations.json` | Snapshot per build | Varies by source; OpenAQ's [terms](https://docs.openaq.org/about/terms) require crediting OpenAQ and each original source (here ODC-BY for EEA monitors, CC BY 4.0 for AirGradient sensors) | Sparse and clustered: all 6 stations sit to the east, in Neukölln. The 1 km ring is our assumed reach, not a sensor property; real representativeness depends on station type ([Directive 2008/50/EC, Annex III B](https://www.legislation.gov.uk/eudr/2008/50/annex/III/adopted): ≥ 100 m of street for traffic sites, several km² for urban background). Sensors are shown by maker only, since their names and owners can point at a home |
| [OpenFreeMap](https://openfreemap.org/) basemap | Streets, labels | Keyless vector style | Weekly (TODO: verify) | © OpenMapTiles, © OpenStreetMap contributors (ODbL) | Basemap only |

## Architecture

```mermaid
flowchart LR
  subgraph Build time
    S1[scripts/ STAC search + pairing] --> D1[data/scenes.json<br/>data/landsat-scenes.json]
    S1 --> S3[scripts/ read SCL / QA_PIXEL<br/>over the demo area]
    S3 --> D3[data/cloud-masks/*.json<br/>+ area cloud %]
    S2[scripts/ OpenAQ fetch] --> D2[data/openaq-stations.json]
  end
  subgraph Browser
    D1 & D2 & D3 --> APP[React app<br/>URL state + Zustand]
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
- **Absence derived at build time.** Cloud and cloud-shadow masks come from each scene's own quality band (Sentinel-2 SCL, Landsat QA_PIXEL), read only over the demo area by `pnpm data:fetch` and saved as small files. The browser draws them as hatch without decoding extra bands, and every cloud % describes this area, not a 110–185 km scene.
- **No backend yet.** Annotations sit behind an `AnnotationStore` interface backed by `localStorage` and seed JSON. A real backend replaces it by implementing the same interface (list, create, reply, contest, change status) over HTTP, with no UI changes. In the demo, notes never leave the contributor's device; a pin on someone's street is personal data, so a shared backend needs a privacy policy first.
- **GitHub-backed review: considered, deferred.** Reviewing notes as pull requests would exclude non-technical contributors, publish every note under an account, and hard-code one governance model before it is co-designed. It remains a possible backend behind `AnnotationStore`.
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
| Build-time raster reading | `@cogeotiff/core` 9.5 + Node `zlib` + `proj4` 2.23 (devDependencies) |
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

- **Accessibility:** WCAG 2.2 AA. Every panel is keyboard-usable, map features are also listed, notes can be placed from the keyboard at the map centre, focus is visible, reduced motion is respected, and nothing relies on colour alone. The e2e test fails on any axe violation.
- **Testing:** Vitest + Testing Library for logic and components; Playwright for the smoke test. CI runs lint, typecheck and tests on every push.
- **Performance budget:** first meaningful map render under 3 s on a mid-range laptop over 4G. deck.gl and raster code are lazy-loaded. Check with `pnpm analyze` and Chrome DevTools throttling.

## Status

- [x] **Step 1:** Starter repo: configs, skills, CLAUDE.md, README, app shell
- [x] **Step 2:** Basemap (OpenFreeMap Positron) + lazy deck.gl interleaved overlay + camera in URL (`lng`, `lat`, `zoom`), panning limited to the demo area; Netlify preview at https://blind-spot-atlas.netlify.app. The dark basemap was dropped in Step 5: Positron stays in both themes.
- [x] **Step 3:** `pnpm data:fetch` picks 3 Sentinel-2 scenes into `data/scenes.json` (Zod-validated); Sentinel-2 true-colour COG layer under the labels; layer switch and scene cards in the panel, both in the URL (`sentinel2`, `scene`). OpenAQ fetch moved to Step 6.
- [x] **UI/UX pass 1 (16 Nov 2026):** Map chrome and honesty overlays, all token-driven: a collapsible legend control; the demo-area CoverageEdge outline (dashed); the Sentinel-2 ResolutionGhost pixel grid, shown exactly when the panel says you're past finest detail; a metric scale bar, a compact attribution control and a locator chip. Identity: satellite-teal brand tokens wired into `--primary`/`--ring`, hatched mark in a compact h-12 header, manual light/dark theme toggle (stored choice overrides the OS; map chrome re-themes with it). Layout: full-screen map with a draggable, snap-to-three bottom-sheet layer panel on phones (tablet and desktop keep the aside); About page drafted; Review hidden from nav until Step 8. Playwright gains mobile (`Pixel 7`) and tablet (`iPad Mini`) projects running the smoke and axe tests. Screenshots in `docs/screenshots/`.
- [x] **UI/UX pass 2 (panel IA, 17 Nov 2026):** the reusable layer-row pattern (`LayerRow`: title, source badge, visibility switch, expandable data card) and `LayerGroup` sections (today only "Imagery" — empty groups are never rendered); Sentinel-2 ships the first real data card, validated by `dataCardSchema` (every claim cites a numbered source or shows "TODO: verify") and rendered by the generic `DataCard`; its pass rate is measured from the manifest, not quoted; each scene card now explains its selection reason in one visible line. Expansion state lives in `layer-ui-store`. Landsat and later layers plug into the same row.
- [x] **UI/UX pass 3 (notes interaction + tabs, 17 Nov 2026):** reading a note and moving the map are separate gestures — list rows expand in place; only the explicit "Show on map" flies (a one-shot locate request, not a selection side effect). Markers become round badges with a lucide icon and hue per kind (selected fills solid; a note made on another image fades and carries a clock), a hover tooltip with the title cut to one line, and a click popup (kind, title, excerpt, Show on map / More in panel, Escape or click-away to close). "Roughly how big" extents become dashed rings with a whisper of fill, shown only for the hovered or selected note, so they stop reading as shadow or as targets. On phones, opening a popup or locating collapses the bottom sheet so the map is actually visible. The panel becomes two tabs — Layers / Notes (with count) — so notes stop living below the fold. The tabs are full-bleed file dividers (a `folder` variant of the design-system Tabs), composed as `PanelTabs.Layers` / `PanelTabs.Notes`. "More in panel" opens the Notes tab with that note highlighted in its kind's hue, expanded and scrolled to the middle. The legend becomes three short groups (gaps in this image, map, notes) with one line per entry and one swatch column. Scene cards show the sensor on the map in full and its partner on one "Paired:" line; the curation note sits behind "How these 3 of 176 passes were picked".
- [x] **Step 4a:** Sentinel-2 drawn from its B04/B03/B02 bands with `MultiCOGLayer` (rescale computed from each scene's STAC `raster:bands` scale/offset; display max 0.20 reflectance, matched to ESA's TCI look). Past finest detail (`isSensorPixelVisiblyEnlarged`, ~zoom 13.8) pixels switch to hard-edged squares via `resampling: "nearest"`, with no re-download; the legend entry and panel note use the same check, and the misaligned Web Mercator grid is off.
- [x] **Step 4b-1:** Landsat 8/9 as the 30 m comparison for Sentinel-2. `pnpm data:fetch` keeps Tier 1 passes covering the demo area (one per pass), pairs every Sentinel-2 scene with its nearest Landsat pass and adds the clearest same-day pair (2 May 2026, 14 min apart, both cloud-free) as a fourth scene; writes `data/landsat-scenes.json`. The browser fetches a Planetary Computer SAS token only when Landsat is chosen and refreshes it before expiry. One shared `useTrueColorLayer` draws either sensor, keeps the previous image until the next loads, and switches to hard-edged pixels via the same check (Landsat ~zoom 12.2). A two-option control "Sentinel-2 · 10 m | Landsat · 30 m" (URL `imagery`) flips the same view; legend, note and loading text follow the active sensor. Each scene card describes both halves of its pair (satellite, time or gap, pixel size, cloud) and marks the one on the map. Deduplicating passes corrected the Sentinel-2 count from 209 to 176.
- [x] **Step 5a: absence before polish.** `pnpm data:fetch` reads each Sentinel-2 scene's SCL band (and each Landsat partner's QA_PIXEL) over the demo area only; saves cloud and cloud-shadow masks plus **cloud % for the demo area**, which replaces the tile-level figure on cards and in scene selection. The map draws masked pixels as the `NoData` hatch, the legend's "Hatch means no data" becomes true on the map, and selection rules ("clearest", "partly cloudy") describe Tempelhof rather than the whole tile. Medium-probability cloud (SCL 8, Landsat dilated cloud) is drawn with the `LowConfidence` stipple; cloud, cirrus, shadow and no data (SCL 0, 1, 3, 9, 10) with the `NoData` hatch. Masks are rectangles on the bands' real pixel edges, loaded lazily per scene (`data/cloud-masks/`). Reads 244 quality bands in ~70 s with `@cogeotiff/core` + Node's `zlib` + `proj4` (`@developmentseed/geotiff` needs the browser's `DOMParser`). Judging by the area changed the picks: 15 Nov is now both most recent and clearest (0% cloud here, 18% for the tile).
- [x] **Step 4b-2:** the imagery row follows the active sensor (title "Sentinel-2 true colour" / "Landsat true colour", source badge, finest-detail line and data card); `buildLandsatDataCard` cites the STAC item, QA band, pairing rules and USGS pages, and states the high-confidence-only mask as a finding; scene-card sensor rows drop the pixel size (the sensor control shows it) and put "+ x% shadow" on its own line. Licence lines and SCL/QA_PIXEL class meanings checked against Copernicus and USGS primary sources on 17 Nov 2026, clearing every "TODO: verify" on both cards.
- [x] **Step 5b: the Blind spots view (18 Nov 2026).** A labelled "Blind spots" button beside the legend and a switch at the top of the Layers tab, both bound to one URL param (`blindSpots`), so the view survives a reload and a shared link. The view puts a veil over the imagery (a `--grammar-blind-spots-veil` token, under the masks so the gaps stay at full strength) and draws the NoData hatch over everything outside the study area. Notes not flagged as blind spots are hidden on the map and in the list, which says "N other notes hidden in this view". The legend adds "Out of range" and says only flagged notes show. The panel names each kind with what it covers now: not observed (this image's cloud and shadow over the study area), out of range, and flagged by people (a count, or how to flag one).
- [x] **Layers panel redesign, part 1 (18 Nov 2026).** The top of the Layers tab becomes three calm sections with no boxed cards. *Now viewing* answers "what am I looking at?" for the image on the map: a prominent date with the scene's tag, satellite, time and pixel size, cloud and shadow over the study area as bars in the NoData hatch (not the accent, which means "selected"), the reason the scene was picked and its paired pass. With Landsat on it describes the Landsat image; with imagery off (its switch now sits beside the heading) it dims and says "Imagery is off." *Sensor* keeps the Sentinel-2 / Landsat switch, with the data card one button away. *Scenes* replaces the scene cards with a 12-month timeline: "3 scenes picked from 176 passes", one dot per pair at its real date (even spacing would suggest equal gaps), each labelled with its date and cloud % for the sensor on the map, so scenes compare at a glance; a label that would touch its neighbour drops to a second row. The dots are a radio group (one tab stop, arrow keys in date order), and the median-cloud footnote stays. **Later:** past about six scenes two label rows stop being enough, so labels show only on the selected dot, the rest on hover and focus. The Blind spots group above these sections is interim and is redesigned in part 2.
- [x] **Layers panel redesign, part 2, and map controls (18 Nov 2026).** *Out of range* gets its own look in the Blind spots view: a plain muted veil outside the study area, edged by its dashed outline, so the map keeps exactly two gap patterns (hatch = not observed, dots = possibly cloud) and outside the study area never reads as missing data. *Cloud %* now means the same for both sensors, certain plus possible (Sentinel-2's stored figure already counted its medium-probability cloud, Landsat's left out dilated cloud); Now viewing keeps the headline with "11% certain · 11% possible" under it and a hatched-then-dotted bar, and both data cards state the definition. The floating legend stays as the key to the map, so the Layers tab ends with the Blind spots switch, moves below the scenes, and fits a 900 px-high window without scrolling (tighter spacing throughout); "Sources and method" is an info icon beside the Layers tab label, linking to a new anchor on About. On the map, the top right holds a labelled "Add a note" (the same crosshair flow as the Notes tab) and "Blind spots" with a visible On/Off, both beside the legend button, which fills while the legend is open; map buttons have a solid fill and a shadow so they stay visible over bright cloud and dark imagery. The place label sits above the scale bar, the first framing keeps the study area clear of the controls, and the attribution carries the credit the image on screen requires ("Contains modified Copernicus Sentinel data [year]", or USGS's line for Landsat). On phones the sheet starts lowered, so the whole study area is framed above its peek.
- [x] **Step 5: the rest of the uncertainty grammar (18–19 Nov 2026).** *StaleData:* anything since an image was taken is unseen, so Now viewing and the legend header show its age in whole days, with the StaleData badge past 30 days (stated in hidden text too, not by colour alone). *Uncertain beyond cloud:* Sentinel-2's unclassified pixels (SCL 7) are drawn with the dots but never counted in cloud %, and the dotted pattern is renamed Uncertain in the legend and both data cards (re-fetched: picks unchanged, 175 passes). *ResolutionGhost:* the grid outlines Sentinel-2's real 10 m pixel edges, tilt included, computed at build time from the STAC grid (`pnpm data:grid` → `data/pixel-grid-sentinel2.json`) and loaded lazily; Landsat gets no grid until after the LOI. *Layout:* between 768 and 1024 px the panel is 320 px wide (the map gets about 58% of iPad portrait); the header and panel fit a 320 px screen, checked by a plain 320 px e2e browser, since phone emulation hid the overflow. *Design review #1:* the open tab is in the URL (`panel=notes`); the About page matches the app as built; credit links are underlined; `color-scheme` and `theme-color` follow the theme; the phone sheet contains its own overscroll; enabled controls show a pointer cursor again (Tailwind v4 dropped it). The dark basemap was dropped.
- [x] **Layers panel, part 3: switching scenes (19 Nov 2026).** Testing showed people didn't notice they could switch scenes: the timeline read as a chart. Now viewing gets ‹ › beside the date (named for where they go, disabled at the ends). Timeline labels stay on one row, sliding apart when close, and each dot with its label is one radio-like target with hover and focus. The Scenes heading reads "3 of 175 passes · Pick one to compare", and the arrow-key hint shows only on keyboard focus. The image's age joins the details line. Cloud and shadow bars show on every scene, with one line under both: "From the scene's quality band.", or on a clear scene "Quality band found no cloud or shadow here." The tag moves from a pill by the date into "Why this scene · {tag}", with a short reason that keeps its rule's numbers; the clear pair is "Clearest pair". The Landsat pairing becomes a caption under the sensor switch, always describing the option you'd switch to. "Sources and method" returns as a labelled link at the foot of the tab, replacing the info icon by the tab label. Sections are split by hairlines with 16 px either side, and the tab still fits a 900 px-high window and iPad portrait. On phones the half-raised sheet scrolls to the end of both tabs (it kept its full height below the screen edge). Dates read "Sep", not en-GB's "Sept".
- [x] **Step 6a: air-quality stations (19 Nov 2026).** `pnpm data:openaq` (also run by `pnpm data:fetch`, which checks the key first) searches OpenAQ v3 2 km beyond the study area and keeps fixed stations that reported in the last 12 months, pollutants only; it counts the silent and mobile ones it leaves out. Today: 6 stations (3 EEA monitors, 3 AirGradient sensors), 1 inside the study area, all to the east. A switch under *Other data* in the Layers tab (URL `airQuality`) draws each as a diamond (filled = monitor, hollow = sensor, OpenAQ's own split) with a 1 km dashed ring labelled "assumed reach": light, with a casing so it reads on imagery, and unfilled, since overlapping fills would darken as if more were measured. The row leads with the gap ("An assumed 1 km reach covers 13% of the area"); its data card lists every station (the keyboard route to the map) and says the ring is our simplification, citing the EU siting rules for real representativeness. Sensors appear as "Sensor (AirGradient)", with owners credited only in the licence line. The map credit adds "Air quality: OpenAQ (EEA, AirGradient)" while the layer is on. The Blind spots switch left the Layers tab (the map button remains) so the tab still fits a 900 px-high window.
- [x] **Stations follow the timeline (19 Nov 2026).** The OpenAQ step also fetches, for every image the map can show (each Sentinel-2 scene and its Landsat partner), each station's hourly PM2.5 for the hour holding the pass, or the nearest hour that day (`/v3/sensors/{id}/hours`, one request a second). The stations then describe the same image as Now viewing, even with imagery off: a station that reported shows its reading ("PM2.5 23.3 µg/m³ · hourly, 10:00–11:00 UTC", raw, no index); one silent that day is muted and struck through with no ring, so the coverage % is recomputed per date; one not running yet isn't drawn. The row reads "4 of 6 stations reported PM2.5 on 23 Mar 2026". Sensors carry "less precise than a monitor", cited on the card to the US EPA's air sensor performance page. Stations can be hovered and clicked like notes (card with "Zoom to reach" and "More in panel"), and outside the study area they are muted in the Blind spots view.
- [x] **Step 6b: wildlife records (19 Nov 2026).** `pnpm data:gbif` (also run by `pnpm data:fetch`) fetches GBIF human observations in the study area from 15 days either side of each image the map can show (stopping at the fetch day), counted into 100 m squares. A *Wildlife records* switch under *Other data* (URL `gbif`) draws the squares that hold a record, darker for more (1 · 2–9 · 10+); an empty square means no one recorded there, and the legend says so. They follow the timeline like the stations: "394 records within 15 days of 08 Aug 2026, in 201 of 1,394 squares" against 30 in 13 for 15 Nov. The data card cites observer bias (Hughes et al. 2021), explains that records arrive late (this year so far against last), states how many records give a location within 100 m, says the city tree register is left out and why, breaks the licences down (flagging CC BY-NC as non-commercial), and credits GBIF.org with the access date and the main datasets' default citations. Squares behave like stations and notes: hovering one shows its count, window and most-recorded species; clicking opens a card that lists what was "recorded here by people" (top species by scientific name, "+ N more", records not identified to species), how many give a precise location and the datasets, and ends "No record doesn't mean absent: it means nobody logged it.", with "Zoom to square" and "More in panel". The data card lists the ten busiest squares as the keyboard route. GBIF has no explicit rule for this kind of use; see Data sources.
- [x] **Ground gaps in the Blind spots view (19 Nov 2026).** The air-quality and wildlife layers lead with their own gaps there, as the imagery does, in a look of their own: not the satellite's hatch or dots, since "not measured on the ground" is a different blind spot from "not observed by the satellite". Air quality keeps only stations whose ring (the one they'd have when reporting) touches the study area; silent ones stand out, reporting ones fade back, and the squares beyond every reporting station's reach get a faint slate tint with a dashed outer edge, "Air not measured". Wildlife squares with records fade back (hover and click still work), and the squares with none get a faint plum tint with a solid outer edge, "No wildlife records published for this window", with a note that recent records are still being published. Only each patch's outer edge is drawn, and dashed against solid keeps the two apart without relying on colour. All coverage figures now count the study area's 100 m squares (`src/lib/study-grid.ts`), the same squares the map draws, so the row, card and legend ("87% of the area", "92%") always match the map.
- [x] **Step 6: GBIF + OpenAQ with data cards** (6a, 6b above).
- [x] **Step 7a: notes you can see.** Four kinds of note (measurement, interpretation, situated knowledge, speculation), each with its own required field in a Zod schema shaped after W3C Web Annotation (body, target, created), the view it was made in and the exact image it refers to. `AnnotationStore` serves 8 illustrative seeds (two per kind, two flagged as blind spots, every invented one starting "Example") plus this device's notes from `localStorage`, falling back to the seeds when storage is blocked or corrupt. The map draws one marker per kind with a soft circle for "roughly how big?"; notes made on another image are faded and say which image they were made on (marker style revised in UI/UX pass 3). The panel's Notes list is the keyboard route to every marker; opening a note moves the map to it, clicking a marker opens its note. The Allmende-Kontor garden is placed from OpenStreetMap (location marked TODO: verify).
- [x] **Step 7b: adding a note.** "Add a note" in the Notes tab shows a crosshair at the map centre: pan to aim (arrow keys work) or click the spot, then the form opens in the panel. Right-click (or long press) on the map offers "Add a note here" as a shortcut; map rotation is off so right-drag doesn't rotate. The form picks the kind first and shows only that kind's required field; title, note, rough size and the author's name (required) follow. Built from the design system's new Field, Input, Textarea, Checkbox and RadioGroup with react-hook-form and the same Zod rules stored notes must pass (`annotationFieldSchemas`), so the form can't accept a note the store rejects; errors are linked to their fields and focus moves to the first one. The note records the view and the exact image on screen, saves to `localStorage` (or for this session only, said plainly, when storage is refused), and appears highlighted in the list. Any note can be deleted after a confirmation. The illustrative seeds are trimmed to one per kind (soil moisture, the dry-grass reading on the 08 Aug image, the flooding corner, the night speculation); deleting one hides it on that device for good (its id is kept in `localStorage`, since the bundled seed file can't change), with no way to bring it back. Spots outside the study area are refused.
- [x] **Fixes after 7b (18 Nov 2026):** the study-area outline stays visible in dark mode (its light colour fills the gaps between the dark dashes, as wide as the dash, so on the light basemap it reads as a plain dash and on dark imagery as dark-light); the panel's bottom padding now sits under the last control (the tabs no longer squeeze to the panel height); invalid form fields keep their label and help text neutral, with only the error message and border red; screenshots in `docs/screenshots/` refreshed for notes, gaps and the new panel (the retired pixel-grid shot is replaced by enlarged pixels).
- [x] **Step 7c: blind spots and export.** The add-note form has "This is a blind spot" (the note keeps its kind's look, so local knowledge never reads as measured absence), and the map's right-click menu gains "Flag a blind spot here", which opens the form with it ticked. Flagged notes show a "Blind spot" label in the list, popup and tooltip; their map treatment waits for the Blind spots view (Step 5). "Download notes" saves every note on this device as a W3C Web Annotation collection (JSON-LD): the kind becomes the motivation (measurement → describing, interpretation → assessing, situated knowledge → commenting, speculation → questioning), the text, the kind's own field and tags (kind, blind spot, illustrative) become bodies, and the targets are the exact image (its STAC item) and the place as a geo URI (RFC 5870) with the rough size as its uncertainty. W3C has no map selector of its own, so tools may list the place without drawing it. The title travels as schema.org `name`.
- [x] **Step 7: Typed annotations** (7a–7c above).
- [x] **Step 8a: review queue (19 Nov 2026).** Every note has a review thread that only grows: start a review, accept, contest (a reason is required) or reply, each with a name, a time and a why. A note's status (proposed, under review, accepted, contested) is never stored: it is the latest status-changing step, so it can't change without a who and a why. The Review page (back in the navigation) groups notes by status with their threads and actions, says plainly that "in this demo, anyone can" do any of it, including on their own notes, and ends with the open questions for LAS's community (who reviews, self-acceptance, resolving contested notes, kinds reviewed differently, notes on retired images). The four examples carry an illustrative history, one per status. Steps on your own notes are saved with them; steps on the examples are kept on this device beside them, as deleted examples are, and every storage access is wrapped. Status shows in the notes list and popup (icon and word, not colour alone), not on map markers. "Download notes" adds each step as a W3C annotation on the note it reviews ("assessing" or "replying"). Below 448 px the header tightens, and below 384 px its name is hidden visually (kept for screen readers), so three nav items fit a 320 px screen.
- [x] **Step 8: review queue, About page, attribution (19 Nov 2026).** The review queue is 8a above. The About page now covers every layer's data card, the ground gaps in the Blind spots view, ground data following the timeline, review in the open (linked to the Review page) and the OpenAQ and GBIF licences. The map's credit links are underlined at last: MapLibre's own stylesheet isn't in a cascade layer, so it beat the Tailwind class meant to underline them; the rule now lives unlayered in `index.css`, and a smoke test checks the underline and runs axe once the data credits have loaded (it fails without the fix).
- [ ] Step 8b: **Blind-spot report**, only if time allows before the LOI (early December); otherwise it moves to the Roadmap as a fellowship-year deliverable. Turns the current map view into a shareable report of what its data can and can't show. It is built only from figures the app already computes (no AI-written interpretation), so it can't claim more than the map does:
  - the area, scene date, sensor and which layers are on;
  - the gaps: % not observed and uncertain, which air stations reported, where wildlife records cluster, and what is out of range;
  - flagged notes, by kind;
  - every source with its licence and attribution;
  - a map snapshot and a link back to the exact view;
  - "What this report can't tell you": resolution limits, the assumed station reach, observer bias.

  Formats: a print-friendly page that saves as PDF, and optionally JSON.
- [x] **Step 9: accessibility, performance and design review (19 Nov 2026).** axe is clean in nine states (both themes, phone and desktop, Blind spots view, every popup and form). Fixed from the review: the map's credit line no longer runs under the place name on desktop; the Notes tab counts only the notes the map is showing (the Blind spots view hides some); a review step made on this device can be withdrawn (it stays in the thread, marked "withdrawn by", and the status comes from the steps left; it exports as a W3C annotation on the step it takes back); the GBIF snapshot loads after the map paints, in its own chunk (the map route drops from 1.47 MB to 1.32 MB, 379 to 369 kB gzipped); on phones the legend stops above the sheet and scrolls, by keyboard too; required fields are announced as required; and every animation and transition is cut short under reduced motion, popovers and tooltips included. The intermittent add-note form test passed 20 runs in a row (15 alone, 5 in the full suite), so it is closed as fixed by 767786e. The review's other findings are proposals, not done.
- [ ] Step 10: Production deploy; live URL; final README pass. Decide the data cards' unlinked project-rule sources ("scene selection rules", "pairing rules"): link them to the scripts on GitHub if the repo goes public, otherwise drop them (the claims keep their other sources)

**Next:** Step 10, the production deploy (or 8b, the Blind-spot report, if time allows before the LOI). No more Landsat or GBIF work before the LOI.

## Related work

- **[Recogito](https://github.com/recogito)** ([Pelagios Network](https://pelagios.org/)): collaborative annotation of texts, images and maps, from the digital humanities. Not adopted here, since this demo needs typed, sensor-aware notes on a live map, but close in spirit. Its open-source annotation libraries use the W3C Web Annotation data model.
- **[W3C Web Annotation Data Model](https://www.w3.org/TR/annotation-model/)**: an open standard for annotations. Our notes map onto it, and "Download notes" exports them as W3C JSON-LD, so they can move to Recogito and similar tools: a cheap step towards LAS's question 4 (sustaining the shared space).

## Roadmap (fellowship year)

- Co-design review and governance rules with LAS's community.
- A real backend and accounts behind `AnnotationStore`, with a privacy policy for location-based notes (a GitHub-backed store is one option, see Key decisions).
- More datasets and places, chosen with the community.
- **Your own study area:** people draw a small area on the map (size-capped, shareable in the URL) and the atlas finds scenes for it and computes its gaps in the browser, in a Web Worker, instead of at build time: the same scene-selection rules, quality-band masks and cloud %, with gaps shown as "still loading" (never as clear ground) until computed. Notes then belong to the area they were drawn in. Open questions: areas spanning two satellite tiles, places with no usable scene, and whether a backend should cache results.
- **More image sources, chosen from a select:** when a third source arrives (candidates: Berlin's ~20 cm aerial photos, Sentinel-1 radar, which sees through cloud, and Landsat's thermal band), the two-option Sentinel-2 / Landsat switch becomes a select in the imagery row's title. Each option shows sensor, pixel size and provider, and unavailable ones stay listed but disabled with a reason; the `imagery` URL parameter keeps working. Until then the switch stays: with two sources it keeps the 10 m vs 30 m comparison one click away.
- **Blind-spot report:** a shareable report of what a map view's data can and can't show (gaps, stations that reported, where records cluster, flagged notes, every source and licence, a snapshot and a link back to the view, and what it can't tell you), built only from the app's own figures, as a printable page (PDF) and JSON. Step 8b if time allows before the LOI; otherwise a fellowship-year deliverable.
- Publish the uncertainty and absence components as a reusable package.

## Licence and credits

Code: MIT. Data remains under its original licences (see Data sources); attribution is shown in the app.
Built by Christian Otu.
