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
      label: ticks.length % MONTHS_PER_LABEL === 0 ? monthFormatter.format(monthStart) : null,
    })
    monthStart = new Date(Date.UTC(monthStart.getUTCFullYear(), monthStart.getUTCMonth() + 1, 1))
  }
  return ticks
}

/** Space kept between two labels on the same row. */
export const TIMELINE_LABEL_GAP_PX = 8

export interface TimelineLabelPlacement {
  /** Centred under the dot, or aligned inward when centring would cross an edge. */
  align: 'start' | 'center' | 'end'
  /** 0 under the axis; 1 one row lower (with a stem), when row 0 would collide. */
  row: 0 | 1
}

/**
 * Lays out one label per dot (fractions in date order). A label that would touch the one
 * before it on row 0 drops to row 1. With no measured width yet, everything stays on row 0
 * and only the edges align inward, so nothing is clipped.
 *
 * Past about six scenes, two rows stop being enough: the rule then is labels only on the
 * selected dot, with the rest on hover and focus (not needed for today's curation).
 */
export function layoutTimelineLabels(
  fractions: readonly number[],
  trackWidthPx: number | null,
  labelWidthPx: number,
): TimelineLabelPlacement[] {
  if (trackWidthPx === null) {
    return fractions.map((fraction) => ({
      align: fraction < 0.15 ? 'start' : fraction > 0.85 ? 'end' : 'center',
      row: 0,
    }))
  }
  const lastRightEdgeByRow = [Number.NEGATIVE_INFINITY, Number.NEGATIVE_INFINITY]
  return fractions.map((fraction) => {
    const dotX = fraction * trackWidthPx
    const halfWidth = labelWidthPx / 2
    const align =
      dotX - halfWidth < 0 ? 'start' : dotX + halfWidth > trackWidthPx ? 'end' : 'center'
    const leftEdge =
      align === 'start' ? dotX : align === 'end' ? dotX - labelWidthPx : dotX - halfWidth
    const firstRowRightEdge = lastRightEdgeByRow[0] ?? Number.NEGATIVE_INFINITY
    const row = leftEdge >= firstRowRightEdge + TIMELINE_LABEL_GAP_PX ? 0 : 1
    lastRightEdgeByRow[row] = leftEdge + labelWidthPx
    return { align, row }
  })
}
