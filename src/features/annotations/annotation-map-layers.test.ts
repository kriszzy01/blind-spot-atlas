import { describe, expect, it } from 'vitest'
import { describeSourceImage, isAnnotationStale } from '@/features/annotations/annotation-format'
import {
  buildAnnotationMapFeatures,
  markerIconId,
} from '@/features/annotations/annotation-map-layers'
import { seedAnnotations } from '@/features/annotations/annotation-store'

const augustNote = seedAnnotations.find(
  (annotation) => annotation.dataVersion.sceneId === 'S2C_T33UUU_20260808T101753_L2A',
)
if (!augustNote) throw new Error('No seed made on the August image')
const novemberSceneId = 'S2A_T33UUU_20261115T101213_L2A'

describe('isAnnotationStale', () => {
  it('is stale only when a different image is on screen', () => {
    expect(isAnnotationStale(augustNote, novemberSceneId)).toBe(true)
    expect(isAnnotationStale(augustNote, augustNote.dataVersion.sceneId)).toBe(false)
    expect(isAnnotationStale(augustNote, null)).toBe(false)
  })

  it("names the note's own image date", () => {
    expect(describeSourceImage(augustNote)).toBe('made on the 08 Aug 2026 image')
  })
})

describe('buildAnnotationMapFeatures', () => {
  const freshNote = seedAnnotations.find(
    (annotation) =>
      !isAnnotationStale(annotation, novemberSceneId) && annotation.target.roughSize !== 'spot',
  )
  if (!freshNote) throw new Error('No fresh seed with a rough size')

  it('draws one badge per note: solid when selected, with a clock when stale', () => {
    const { markers } = buildAnnotationMapFeatures(seedAnnotations, novemberSceneId, null, null)
    expect(markers.features).toHaveLength(seedAnnotations.length)
    const markerFor = (annotationId: string) =>
      markers.features.find((feature) => feature.properties?.annotationId === annotationId)

    expect(markerFor(augustNote.id)?.properties).toMatchObject({
      iconId: markerIconId(augustNote.kind, 'stale'),
      isStale: true,
    })
    expect(markerFor(freshNote.id)?.properties?.iconId).toBe(
      markerIconId(freshNote.kind, 'default'),
    )

    const selected = buildAnnotationMapFeatures(
      seedAnnotations,
      novemberSceneId,
      augustNote.id,
      null,
    )
    expect(
      selected.markers.features.find(
        (feature) => feature.properties?.annotationId === augustNote.id,
      )?.properties?.iconId,
    ).toBe(markerIconId(augustNote.kind, 'selected'))
  })

  it('shows the "roughly how big?" ring only for the hovered or selected note', () => {
    expect(
      buildAnnotationMapFeatures(seedAnnotations, novemberSceneId, null, null).extents.features,
    ).toHaveLength(0)

    const { extents } = buildAnnotationMapFeatures(
      seedAnnotations,
      novemberSceneId,
      augustNote.id,
      freshNote.id,
    )
    expect(extents.features.map((feature) => feature.properties?.annotationId).sort()).toEqual(
      [augustNote.id, freshNote.id].sort(),
    )
  })
})
