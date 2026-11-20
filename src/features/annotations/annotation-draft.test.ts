import { describe, expect, it } from 'vitest'
import {
  buildAnnotationFromForm,
  isInStudyArea,
  type NoteContext,
  noteFormSchema,
} from '@/features/annotations/annotation-draft'

const context: NoteContext = {
  id: 'device-note-1',
  point: [13.4, 52.475],
  camera: { lng: 13.4, lat: 52.475, zoom: 15 },
  view: { imagery: 'sentinel2', sceneId: 'S2A_T33UUU_20261115T101213_L2A' },
  image: {
    sensor: 'sentinel2',
    sceneId: 'S2A_T33UUU_20261115T101213_L2A',
    acquiredAt: '2026-11-15T10:16:18.376000Z',
    manifestGeneratedAt: '2026-11-17T16:27:38.027Z',
  },
  createdAt: new Date('2026-11-17T18:00:00.000Z'),
}

const filledForm = {
  kind: 'measurement' as const,
  title: 'Soil after rain',
  text: 'Wet to 10 cm.',
  creatorName: 'Ada',
  roughSize: 'spot' as const,
  methodOrSource: 'Hand probe, 10 cm',
  layersRead: [],
  relationshipToPlace: '',
  framing: undefined,
  observationMethod: '',
  isBlindSpot: false,
}

describe('noteFormSchema', () => {
  it("requires only the chosen kind's own field", () => {
    expect(noteFormSchema.safeParse(filledForm).success).toBe(true)

    const missingMethod = noteFormSchema.safeParse({ ...filledForm, methodOrSource: '  ' })
    expect(missingMethod.error?.issues.map((issue) => issue.path[0])).toEqual(['methodOrSource'])

    // An interpretation needs layers; the empty measurement field no longer matters.
    const interpretation = noteFormSchema.safeParse({
      ...filledForm,
      kind: 'interpretation',
      methodOrSource: '',
    })
    expect(interpretation.error?.issues.map((issue) => issue.message)).toEqual([
      'Choose at least one layer this reading is based on.',
    ])
  })

  it('requires a name, with a message written for people', () => {
    const anonymous = noteFormSchema.safeParse({ ...filledForm, creatorName: ' ' })
    expect(anonymous.error?.issues[0]?.message).toBe('Add your name.')
  })
})

describe('buildAnnotationFromForm', () => {
  it('records the view, the exact image and the author, as a real (not illustrative) note', () => {
    const annotation = buildAnnotationFromForm(filledForm, context)

    expect(annotation).toMatchObject({
      kind: 'measurement',
      methodOrSource: 'Hand probe, 10 cm',
      target: { point: [13.4, 52.475], roughSize: 'spot' },
      view: { camera: context.camera, imagery: 'sentinel2' },
      dataVersion: context.image,
      creator: { name: 'Ada' },
      isIllustrative: false,
      isBlindSpot: false,
      reviewThread: [],
      createdAt: '2026-11-17T18:00:00.000Z',
    })
  })
})

describe('the blind-spot flag', () => {
  it('carries the flag into the saved note, keeping its kind', () => {
    const flagged = buildAnnotationFromForm({ ...filledForm, isBlindSpot: true }, context)
    expect(flagged).toMatchObject({ isBlindSpot: true, kind: 'measurement' })
  })
})

describe('a proposal to observe', () => {
  const proposal = {
    ...filledForm,
    kind: 'speculation' as const,
    framing: 'proposal' as const,
    title: 'Air quality on the west side',
    text: 'Every station is in Neukölln.',
  }

  it('needs to say how it could be observed', () => {
    const withoutMethod = noteFormSchema.safeParse(proposal)
    expect(withoutMethod.error?.issues.map((issue) => issue.path[0])).toEqual(['observationMethod'])
  })

  it('stays a speculation, and keeps the method only on proposals', () => {
    const saved = buildAnnotationFromForm(
      { ...proposal, observationMethod: 'A low-cost PM2.5 sensor' },
      context,
    )
    expect(saved).toMatchObject({
      kind: 'speculation',
      framing: 'proposal',
      observationMethod: 'A low-cost PM2.5 sensor',
    })
    const whatIf = buildAnnotationFromForm(
      { ...proposal, framing: 'what-if', observationMethod: 'typed, then switched away' },
      context,
    )
    expect(whatIf).not.toHaveProperty('observationMethod')
  })
})

describe('isInStudyArea', () => {
  it('accepts points inside the demo area and refuses ones outside', () => {
    expect(isInStudyArea([13.4, 52.475])).toBe(true)
    expect(isInStudyArea([13.3, 52.475])).toBe(false)
  })
})
