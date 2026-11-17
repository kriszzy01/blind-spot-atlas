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
  const { markers, extents } = buildAnnotationMapFeatures(
    seedAnnotations,
    novemberSceneId,
    augustNote.id,
  )

  it('draws one marker per note with its kind icon, labelling only stale ones', () => {
    expect(markers.features).toHaveLength(seedAnnotations.length)
    const augustMarker = markers.features.find(
      (feature) => feature.properties?.annotationId === augustNote.id,
    )
    expect(augustMarker?.properties).toMatchObject({
      iconId: markerIconId(augustNote.kind),
      isStale: true,
      isSelected: true,
      staleLabel: 'made on the 08 Aug 2026 image',
    })
    const freshMarkers = markers.features.filter((feature) => !feature.properties?.isStale)
    expect(freshMarkers.every((feature) => feature.properties?.staleLabel === '')).toBe(true)
  })

  it('draws a soft circle for every note except spots', () => {
    const notesWithExtent = seedAnnotations.filter(
      (annotation) => annotation.target.roughSize !== 'spot',
    )
    expect(extents.features).toHaveLength(notesWithExtent.length)
  })
})
