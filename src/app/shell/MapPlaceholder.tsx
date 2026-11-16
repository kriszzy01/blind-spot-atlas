/** Full-bleed map area. Replaced by the MapLibre map in Step 2. */
export function MapPlaceholder() {
  return (
    <section
      aria-label="Map"
      className="relative flex min-h-[50vh] items-center justify-center bg-muted md:min-h-0"
    >
      <p className="text-sm text-foreground">Map loads here (Step 2)</p>
    </section>
  )
}
