/** A station's map symbol for the legend and list: a filled diamond (monitor) or a hollow one (sensor). */
export function StationSwatch({ isMonitor }: { isMonitor: boolean }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 14 14" className="size-3.5 shrink-0">
      <path
        d="M7 1.5 12.5 7 7 12.5 1.5 7Z"
        fill={isMonitor ? 'var(--air-quality-station)' : 'var(--air-quality-station-halo)'}
        stroke="var(--air-quality-station)"
        strokeWidth={isMonitor ? 0 : 2}
        strokeLinejoin="round"
      />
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
