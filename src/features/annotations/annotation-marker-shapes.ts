import type { AnnotationKind } from '@/features/annotations/annotation-schema'

/**
 * Marker shapes in a unit box (0–1), shared by the map icons (canvas) and the legend and
 * list swatches (SVG), so they can never drift apart. Kind is told by shape, not colour:
 * filled shapes for the three kinds that claim something, an open triangle for speculation.
 */
export type MarkerShape =
  | { form: 'polygon'; points: ReadonlyArray<readonly [number, number]>; isFilled: boolean }
  | { form: 'circle'; radius: number; isFilled: boolean }

export const annotationMarkerShapes: Record<AnnotationKind, MarkerShape> = {
  measurement: {
    form: 'polygon',
    points: [
      [0.22, 0.22],
      [0.78, 0.22],
      [0.78, 0.78],
      [0.22, 0.78],
    ],
    isFilled: true,
  },
  interpretation: {
    form: 'polygon',
    points: [
      [0.5, 0.12],
      [0.88, 0.5],
      [0.5, 0.88],
      [0.12, 0.5],
    ],
    isFilled: true,
  },
  'situated-knowledge': { form: 'circle', radius: 0.32, isFilled: true },
  speculation: {
    form: 'polygon',
    points: [
      [0.5, 0.16],
      [0.86, 0.8],
      [0.14, 0.8],
    ],
    isFilled: false,
  },
}
