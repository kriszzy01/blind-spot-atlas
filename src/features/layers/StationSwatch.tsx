/**
 * A station's map symbol for the legend and list: a filled diamond (monitor) or a hollow one
 * (sensor), muted and struck through when the station was silent that day, like the map.
 */
export function StationSwatch({
  isMonitor,
  isSilent = false,
  isStandingOut = false,
}: {
  isMonitor: boolean
  isSilent?: boolean
  /** The Blind spots view's look: a silent station at full strength, as on the map there. */
  isStandingOut?: boolean
}) {
  const color =
    isSilent && !isStandingOut ? 'var(--air-quality-station-silent)' : 'var(--air-quality-station)'
  return (
    <svg aria-hidden="true" viewBox="0 0 14 14" className="size-3.5 shrink-0">
      <path
        d="M7 1.5 12.5 7 7 12.5 1.5 7Z"
        fill={isMonitor ? color : 'var(--air-quality-station-halo)'}
        stroke={color}
        strokeWidth={isMonitor ? 0 : 2}
        strokeLinejoin="round"
      />
      {isSilent ? (
        <>
          <path d="M2.5 2.5 11.5 11.5" stroke="var(--air-quality-station-halo)" strokeWidth={3} />
          <path d="M2.5 2.5 11.5 11.5" stroke={color} strokeWidth={1.5} />
        </>
      ) : null}
    </svg>
  )
}

/**
 * The assumed reach's look for the legend: a dashed ring around a small diamond, so it can't
 * be mistaken for a note's "roughly how big" ring (dashed, empty, in the note's hue).
 */
export function ReachSwatch() {
  return (
    <span
      aria-hidden="true"
      className="grid size-3.5 place-items-center rounded-full border-[1.5px] border-dashed"
      style={{ borderColor: 'var(--air-quality-reach-edge)' }}
    >
      <span
        className="size-1 rotate-45"
        style={{ backgroundColor: 'var(--air-quality-station)' }}
      />
    </span>
  )
}
