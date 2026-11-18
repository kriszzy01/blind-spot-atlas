/**
 * Buttons that float over the map sit on anything from bright cloud to near-black shadow, so
 * the outline style's translucent fill and faint border vanish there. These give a solid fill,
 * a firmer border and a shadow. Active buttons use the default (filled teal) variant instead.
 */
export const MAP_CONTROL_CLASS_NAME = 'pointer-events-auto shadow-md'

/** Added while a map button is not active (outline variant). */
export const MAP_CONTROL_IDLE_CLASS_NAME =
  'border-foreground/20 bg-background hover:bg-muted dark:border-foreground/25 dark:bg-background dark:hover:bg-muted'
