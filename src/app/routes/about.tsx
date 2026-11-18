import { createFileRoute, Link } from '@tanstack/react-router'
import { SOURCES_AND_METHOD_ANCHOR } from '@/features/layers/MethodLink'

export const Route = createFileRoute('/about')({
  component: AboutRoute,
})

function AboutRoute() {
  return (
    <article className="mx-auto max-w-prose px-[var(--space-gutter)] py-12">
      <h1 className="font-heading text-3xl font-semibold tracking-tight">About and methodology</h1>
      <p className="mt-4 text-pretty text-muted-foreground">
        Blind Spot Atlas is an experimental planetary observatory for one area of Berlin. It shows
        what satellites and sensors see, where they can&apos;t see, and how sure anyone can be. Most
        maps hide their gaps; this one shows them first.
      </p>
      <p className="mt-4 text-pretty text-muted-foreground">
        It is a prototype for the{' '}
        <a
          className="text-primary underline underline-offset-4"
          href="https://www.las-art.foundation/"
        >
          LAS Foundation
        </a>{' '}
        Mozilla Foundation Fellowship 2027–28 (Embedded track).
      </p>

      <h2 className="mt-10 font-heading text-xl font-semibold tracking-tight">
        The four design questions
      </h2>
      <ol className="mt-3 list-decimal space-y-2 pl-5 text-pretty text-muted-foreground">
        <li>How do you represent absence and uncertainty?</li>
        <li>
          How do you distinguish scientific data from interpretation, situated knowledge and
          speculation?
        </li>
        <li>How are contributions reviewed?</li>
        <li>How is the shared space governed and sustained?</li>
      </ol>
      <p className="mt-3 text-pretty text-muted-foreground">
        This demo answers 1 and 2 and sketches 3 and 4. Governance has to be co-designed with
        LAS&apos;s community, so the demo doesn&apos;t pretend to solve it.
      </p>

      <h2 className="mt-10 font-heading text-xl font-semibold tracking-tight">
        How the map stays honest
      </h2>
      <ul className="mt-3 list-disc space-y-2 pl-5 text-pretty text-muted-foreground">
        <li>
          <strong className="font-medium text-foreground">Honest layers.</strong> Every layer will
          carry a data card: source, licence, resolution, revisit time, known biases, and what it
          cannot see. Every claim cites a source.
        </li>
        <li>
          <strong className="font-medium text-foreground">A visible uncertainty grammar.</strong> A
          dashed outline marks the area this demo studies, pixels turn into hard-edged squares once
          you zoom past a sensor&apos;s finest detail (so you see the real pixels, not a smoothed
          guess), and absence is always hatched — never blank. A legend on the map explains each
          mark.
        </li>
        <li>
          <strong className="font-medium text-foreground">Curated scenes, shown as curated.</strong>{' '}
          The Sentinel-2 picker shows why each scene was chosen and from how many passes, because
          picking clear days silently is itself a bias.
        </li>
      </ul>

      <h2
        id={SOURCES_AND_METHOD_ANCHOR}
        className="mt-10 scroll-mt-16 font-heading text-xl font-semibold tracking-tight"
      >
        Data sources
      </h2>
      <ul className="mt-3 list-disc space-y-2 pl-5 text-pretty text-muted-foreground">
        <li>
          Copernicus Sentinel-2 L2A true-colour imagery (10 m), streamed as cloud-optimised GeoTIFFs
          via Earth Search (Element 84, AWS Open Data). Contains modified Copernicus Sentinel data.
        </li>
        <li>
          Basemap streets and labels from OpenFreeMap (© OpenMapTiles, © OpenStreetMap contributors,
          ODbL).
        </li>
        <li>
          USGS Landsat 8/9 Collection 2 Level-2 surface reflectance (30 m), streamed from Microsoft
          Planetary Computer, as the coarser comparison for each Sentinel-2 scene.
        </li>
        <li>
          GBIF biodiversity records and OpenAQ air-quality stations are planned; each will arrive
          with its own data card and limitations.
        </li>
      </ul>

      <h2 className="mt-10 font-heading text-xl font-semibold tracking-tight">Status</h2>
      <p className="mt-3 text-pretty text-muted-foreground">
        This is an early prototype. Sentinel-2 and Landsat imagery (flip between 10 m and 30 m over
        the same spot), the scene picker, map legend and mobile layout exist today; GBIF and OpenAQ
        layers, typed annotations and the review queue arrive in later steps. The{' '}
        <Link to="/" className="text-primary underline underline-offset-4">
          map
        </Link>{' '}
        is the place to start.
      </p>
      <p className="mt-8 text-xs text-muted-foreground">Built by Christian Otu. Code: MIT.</p>
    </article>
  )
}
