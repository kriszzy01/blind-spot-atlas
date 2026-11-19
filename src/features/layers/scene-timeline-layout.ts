import { shortenSeptember } from '@/features/layers/scene-format'

/**
 * Where things sit on the scenes timeline. Pure, so it can be tested without a browser.
 * Dots are placed by their real date on the search period, never evenly spaced: even
 * spacing would suggest equal gaps between passes.
 */

export interface TimelinePeriod {
  start: string
  end: string
}

/** Where a date sits on the period, from 0 (start) to 1 (end), clamped. */
export function timelineFraction(date: string, period: TimelinePeriod): number {
  const startTime = Date.parse(period.start)
  const endTime = Date.parse(period.end)
  const fraction = (Date.parse(date) - startTime) / (endTime - startTime)
  return Math.min(1, Math.max(0, fraction))
}

const monthFormatter = new Intl.DateTimeFormat('en-GB', { month: 'short', timeZone: 'UTC' })

/** Every 3rd month is named; the others are bare ticks. */
const MONTHS_PER_LABEL = 3

export interface TimelineMonthTick {
  fraction: number
  /** "Mar", or null for an unlabelled tick. */
  label: string | null
}

/** One tick on the first of each month inside the period, naming every third month. */
export function timelineMonthTicks(period: TimelinePeriod): TimelineMonthTick[] {
  const start = new Date(period.start)
  const endTime = Date.parse(period.end)
  const ticks: TimelineMonthTick[] = []
  let monthStart = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + 1, 1))
  while (monthStart.getTime() <= endTime) {
    ticks.push({
      fraction: timelineFraction(monthStart.toISOString(), period),
      label:
        ticks.length % MONTHS_PER_LABEL === 0
          ? shortenSeptember(monthFormatter.format(monthStart))
          : null,
    })
    monthStart = new Date(Date.UTC(monthStart.getUTCFullYear(), monthStart.getUTCMonth() + 1, 1))
  }
  return ticks
}

/** Space kept between two neighbouring labels. */
export const TIMELINE_LABEL_GAP_PX = 6

export interface TimelineLabelPlacement {
  /** Centred under the dot, or aligned inward when centring would cross an edge. */
  align: 'start' | 'center' | 'end'
  /** Sideways nudge (px) from that alignment, so neighbouring labels don't touch. */
  shiftPx: number
}

/**
 * Lays out one label per dot (fractions in date order), all on one row under the axis. Edge
 * labels align inward (15 Nov ends under its dot). Labels that would touch slide apart
 * sideways, each staying as close to its own dot as the room allows. With no measured width
 * yet, labels keep their alignment unshifted.
 *
 * Past about six scenes even sliding stops fitting: the rule then is labels only on the
 * selected dot, with the rest on hover and focus (not needed for today's curation).
 */
export function layoutTimelineLabels(
  fractions: readonly number[],
  trackWidthPx: number | null,
  labelWidthPx: number,
): TimelineLabelPlacement[] {
  const alignFor = (dotX: number, width: number): TimelineLabelPlacement['align'] =>
    dotX - labelWidthPx / 2 < 0 ? 'start' : dotX + labelWidthPx / 2 > width ? 'end' : 'center'
  if (trackWidthPx === null) {
    return fractions.map((fraction) => ({
      align: fraction < 0.15 ? 'start' : fraction > 0.85 ? 'end' : 'center',
      shiftPx: 0,
    }))
  }
  const placements = fractions.map((fraction) => {
    const dotX = fraction * trackWidthPx
    const align = alignFor(dotX, trackWidthPx)
    const preferredLeft =
      align === 'start' ? dotX : align === 'end' ? dotX - labelWidthPx : dotX - labelWidthPx / 2
    return { align, preferredLeft, left: preferredLeft }
  })
  // Push right over any overlap, then pull back left from the track's end, so the labels
  // fit between 0 and the track width with a gap between neighbours.
  for (let index = 1; index < placements.length; index++) {
    const previous = placements[index - 1]
    const current = placements[index]
    if (previous && current) {
      current.left = Math.max(current.left, previous.left + labelWidthPx + TIMELINE_LABEL_GAP_PX)
    }
  }
  for (let index = placements.length - 1; index >= 0; index--) {
    const current = placements[index]
    const next = placements[index + 1]
    if (!current) continue
    const rightLimit = next ? next.left - TIMELINE_LABEL_GAP_PX : trackWidthPx
    current.left = Math.max(0, Math.min(current.left, rightLimit - labelWidthPx))
  }
  return placements.map(({ align, preferredLeft, left }) => ({
    align,
    shiftPx: Math.round(left - preferredLeft),
  }))
}
