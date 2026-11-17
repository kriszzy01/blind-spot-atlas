import type {
  Annotation,
  AnnotationKind,
  RoughSize,
} from '@/features/annotations/annotation-schema'
import { formatSceneDate } from '@/features/layers/scene-format'

export const annotationKindLabels: Record<AnnotationKind, string> = {
  measurement: 'Measurement',
  interpretation: 'Interpretation',
  'situated-knowledge': 'Situated knowledge',
  speculation: 'Speculation',
}

/** What each kind's marker shape is, said in words for the legend and screen readers. */
export const annotationKindShapes: Record<AnnotationKind, string> = {
  measurement: 'square',
  interpretation: 'diamond',
  'situated-knowledge': 'circle',
  speculation: 'open triangle',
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
