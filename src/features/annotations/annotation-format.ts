import type {
  Annotation,
  AnnotationKind,
  RoughSize,
  SpeculationFraming,
} from '@/features/annotations/annotation-schema'
import { formatSceneDate } from '@/features/layers/scene-format'

export const annotationKindLabels: Record<AnnotationKind, string> = {
  measurement: 'Measurement',
  interpretation: 'Interpretation',
  'situated-knowledge': 'Situated knowledge',
  speculation: 'Speculation',
}

/**
 * The CSS variable holding each kind's hue (tokens.css). The map icons, list swatches and
 * legend all read these, so a kind's colour can never drift between surfaces.
 */
export const annotationKindColorVars: Record<AnnotationKind, string> = {
  measurement: '--annotation-kind-measurement',
  interpretation: '--annotation-kind-interpretation',
  'situated-knowledge': '--annotation-kind-situated-knowledge',
  speculation: '--annotation-kind-speculation',
}

/** A short preview for the map popup: the first sentence, cut at a word boundary. */
export function annotationExcerpt(text: string, maxLength = 140): string {
  const sentenceEnd = text.search(/[.!?](\s|$)/)
  const cut = sentenceEnd > 0 ? sentenceEnd + 1 : text.length
  const capped = text.slice(0, Math.min(cut, maxLength)).trim()
  if (capped.length >= text.length) {
    return capped
  }
  const lastSpace = capped.lastIndexOf(' ')
  return `${(lastSpace > 40 ? capped.slice(0, lastSpace) : capped).trim()}…`
}

export const roughSizeLabels: Record<RoughSize, string> = {
  spot: 'A spot',
  'about-50-m': 'About 50 m across',
  'about-200-m': 'About 200 m across',
}

/** Diameter of the soft circle drawn for each rough size (none for a spot). */
export const roughSizeDiameterMeters: Record<RoughSize, number> = {
  spot: 0,
  'about-50-m': 50,
  'about-200-m': 200,
}

/** How each speculation framing reads in the form, the list and the export. */
export const speculationFramingLabels: Record<SpeculationFraming, string> = {
  question: 'A question',
  'what-if': 'A what-if',
  proposal: 'A proposal to observe',
}

export const readableLayerLabels = {
  sentinel2: 'Sentinel-2 true colour',
  landsat: 'Landsat true colour',
  'cloud-mask': 'Cloud mask',
} as const

/**
 * A note goes stale when the image on screen is not the one it was made on: it may
 * describe something that image doesn't show. No imagery on screen means nothing to clash.
 */
export function isAnnotationStale(
  annotation: Annotation,
  imageOnScreenSceneId: string | null,
): boolean {
  return imageOnScreenSceneId !== null && annotation.dataVersion.sceneId !== imageOnScreenSceneId
}

/** "made on the 08 Aug 2026 image" */
export function describeSourceImage(annotation: Annotation): string {
  return `made on the ${formatSceneDate(annotation.dataVersion.acquiredAt)} image`
}
