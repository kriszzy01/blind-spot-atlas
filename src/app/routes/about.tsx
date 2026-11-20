import { createFileRoute, Link } from '@tanstack/react-router'
import { SOURCES_AND_METHOD_ANCHOR } from '@/features/layers/MethodLink'

export const Route = createFileRoute('/about')({
  component: AboutRoute,
})

function AboutRoute() {
  return (
    <article className="mx-auto max-w-prose px-[var(--space-gutter)] py-12">
      <h1 className="font-heading text-3xl font-semibold tracking-tight text-balance">
        About and methodology
      </h1>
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

      <h2 className="mt-10 font-heading text-xl font-semibold tracking-tight text-balance">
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
        This demo answers 1 and 2, sketches 3 with an open{' '}
        <Link to="/review" className="text-primary underline underline-offset-4">
          review queue
        </Link>
        , and leaves 4 to LAS&apos;s community: the rules for review and governance have to be
        co-designed with the people who use the atlas, so the demo doesn&apos;t pretend to set them.
      </p>

      <h2 className="mt-10 font-heading text-xl font-semibold tracking-tight text-balance">
        How the map stays honest
      </h2>
      <ul className="mt-3 list-disc space-y-2 pl-5 text-pretty text-muted-foreground">
        <li>
          <strong className="font-medium text-foreground">Honest layers.</strong> Every layer has a
          data card: source, licence, resolution, known biases, and what it cannot see. Every claim
          cites a source. Cloud % means the same for both satellites: cloud the quality band is sure
          of, plus cloud it only thinks is likely.
        </li>
        <li>
          <strong className="font-medium text-foreground">A visible uncertainty grammar.</strong> A
          dashed outline marks the area this demo studies. Gaps take exactly two patterns, both read
          from each scene&apos;s own quality band: a hatch where the ground wasn&apos;t observed
          (cloud, cirrus, shadow, no data) and dots where the band isn&apos;t sure (possible cloud,
          unclassified pixels). Past a sensor&apos;s finest detail, pixels become hard-edged
          squares, with Sentinel-2&apos;s real pixel edges drawn over them. Every image shows its
          age, marked as stale past 30 days. The legend on the map explains each mark.
        </li>
        <li>
          <strong className="font-medium text-foreground">A view that leads with the gaps.</strong>{' '}
          The Blind spots view dims the imagery, mutes everything outside the study area and shows
          only the places people have flagged, so what the map can&apos;t see comes first. Gaps on
          the ground get a look of their own, apart from the satellite&apos;s hatch and dots: the
          area beyond every air-quality station&apos;s reach (dashed edge) and the squares with no
          wildlife records published (solid edge), each with its share of the study area.
        </li>
        <li>
          <strong className="font-medium text-foreground">Curated scenes, shown as curated.</strong>{' '}
          A 12-month timeline places each scene at its real date, says how many passes the scenes
          were picked from and why each was chosen, and notes that the median pass was almost
          entirely cloud here, because picking clear days silently is itself a bias.
        </li>
        <li>
          <strong className="font-medium text-foreground">Ground data on the same day.</strong>{' '}
          Air-quality stations and wildlife records follow the image on the timeline. A station
          shows its PM2.5 for the hour of the pass, or is marked silent that day and loses its ring.
          Wildlife records come from 15&nbsp;days either side of the image, and the map says when
          recent ones are still being published.
        </li>
        <li>
          <strong className="font-medium text-foreground">Four kinds of note, kept apart.</strong>{' '}
          Measurement, interpretation, situated knowledge and speculation each have their own marker
          and required field, so opinion never passes as data. A speculation can be a proposal of
          what should be observed, how and why there, so a gap leads to a way to fill it. Notes stay
          on your device and can be downloaded as W3C Web Annotations.
        </li>
        <li>
          <strong className="font-medium text-foreground">Review in the open.</strong> Every note
          has a review thread: start a review, accept, contest with a reason, or reply. A
          note&apos;s status is its latest step, so it never changes without a who and a why. In
          this demo anyone can review; who should is one of the open questions on the{' '}
          <Link to="/review" className="text-primary underline underline-offset-4">
            Review
          </Link>{' '}
          page.
        </li>
      </ul>

      <h2
        id={SOURCES_AND_METHOD_ANCHOR}
        className="mt-10 scroll-mt-16 font-heading text-xl font-semibold tracking-tight text-balance"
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
          OpenAQ air-quality stations within 2&nbsp;km of the study area, with each one&apos;s
          hourly PM2.5 nearest every image&apos;s pass, fetched at build time. Each gets a 1&nbsp;km
          ring: an assumed reach, our simplification, since how far a station&apos;s readings hold
          depends on its type. Outside the rings, air isn&apos;t measured. Licences vary by source;
          OpenAQ and each source are credited.
        </li>
        <li>
          GBIF wildlife observations from 15&nbsp;days either side of each image, counted into
          100&nbsp;m squares. They show where people looked, not where species live, and recent
          records are still arriving. Berlin&apos;s tree register is left out. Records are CC0,
          CC&nbsp;BY or CC&nbsp;BY-NC (non-commercial); GBIF.org and the main datasets are credited.
        </li>
      </ul>

      <h2 className="mt-10 font-heading text-xl font-semibold tracking-tight text-balance">
        Status
      </h2>
      <p className="mt-3 text-pretty text-muted-foreground">
        This is an early prototype. Today it has Sentinel-2 and Landsat imagery (flip between 10 m
        and 30 m over the same spot) with data cards, cloud masks, the scenes timeline, the Blind
        spots view, OpenAQ air-quality stations and GBIF wildlife records that follow the timeline,
        notes you can add, flag as blind spots, review and download, and layouts for phones, tablets
        and desktop. An accessibility and performance review comes next. The{' '}
        <Link to="/" className="text-primary underline underline-offset-4">
          map
        </Link>{' '}
        is the place to start.
      </p>
      <p className="mt-8 text-xs text-muted-foreground">Built by Christian Otu. Code: MIT.</p>
    </article>
  )
}
