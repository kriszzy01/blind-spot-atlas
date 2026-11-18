import { SHEET_BOTTOM_PX } from '@/app/shell/sheet-store'

export interface FitPadding {
  top: number
  bottom: number
  left: number
  right: number
}

/** Room for the top-right toolbar (12 px inset + 28 px buttons + a gap). */
const TOOLBAR_CLEARANCE_PX = 56
/** Below about 360 px wide the toolbar's buttons stack, two rows deep. */
const STACKED_TOOLBAR_CLEARANCE_PX = 92
const STACKED_TOOLBAR_MAX_WIDTH_PX = 360
/** Room for the scale bar and the place label above it, bottom left. */
const BOTTOM_CONTROLS_CLEARANCE_PX = 76
const DESKTOP_SIDE_INSET_PX = 40
const PHONE_SIDE_INSET_PX = 16
const GAP_ABOVE_SHEET_PX = 16
/** The sheet's peek (its height when lowered, the --sheet-peek token). */
const SHEET_PEEK_PX = 52
/** Never squeeze the study area into less than this; fall back to small insets instead. */
const MIN_FRAMED_HEIGHT_PX = 160

/**
 * Padding for the map's first framing of the study area, so the toolbar, the place label and
 * the scale bar never sit on top of it, and on phones it stays clear of the sheet's peek.
 *
 * Not the half-raised sheet: keeping the area above it would mean centring the camera south
 * of the area, which the map's pan limits (maxBounds) don't allow, so the map pushes the view
 * back and the area lands under the sheet anyway.
 */
export function initialFitPadding({
  isSmallScreen,
  viewportWidth,
  viewportHeight,
  mapTop,
}: {
  isSmallScreen: boolean
  viewportWidth: number
  viewportHeight: number
  /** Where the map starts on screen (below the header). */
  mapTop: number
}): FitPadding {
  const top =
    viewportWidth < STACKED_TOOLBAR_MAX_WIDTH_PX
      ? STACKED_TOOLBAR_CLEARANCE_PX
      : TOOLBAR_CLEARANCE_PX
  const padding = isSmallScreen
    ? {
        top,
        bottom: SHEET_PEEK_PX + SHEET_BOTTOM_PX + GAP_ABOVE_SHEET_PX,
        left: PHONE_SIDE_INSET_PX,
        right: PHONE_SIDE_INSET_PX,
      }
    : {
        top,
        bottom: BOTTOM_CONTROLS_CLEARANCE_PX,
        left: DESKTOP_SIDE_INSET_PX,
        right: DESKTOP_SIDE_INSET_PX,
      }
  const mapHeight = viewportHeight - mapTop
  const framedHeight = mapHeight - padding.top - padding.bottom
  return framedHeight >= MIN_FRAMED_HEIGHT_PX
    ? padding
    : { top: 40, bottom: 40, left: padding.left, right: padding.right }
}
