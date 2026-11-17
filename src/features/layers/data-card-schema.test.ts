import { describe, expect, it } from 'vitest'
import { dataCardSchema } from '@/features/layers/data-card-schema'

const validSource = { id: 'stac', label: 'STAC item', url: 'https://example.org/item' }

function cardWithField(field: {
  term: string
  value: string
  sourceIds: string[]
  needsVerification: boolean
}) {
  return { layerId: 'test', fields: [field], sources: [validSource] }
}

describe('dataCardSchema', () => {
  it('accepts a claim with a known source', () => {
    const card = cardWithField({
      term: 'Resolution',
      value: '10 m',
      sourceIds: ['stac'],
      needsVerification: false,
    })

    expect(dataCardSchema.safeParse(card).success).toBe(true)
  })

  it('accepts an unsourced claim only when it is marked for verification', () => {
    const unsourced = { term: 'Revisit', value: '5 days', sourceIds: [] }

    expect(
      dataCardSchema.safeParse(cardWithField({ ...unsourced, needsVerification: true })).success,
    ).toBe(true)
    expect(
      dataCardSchema.safeParse(cardWithField({ ...unsourced, needsVerification: false })).success,
    ).toBe(false)
  })

  it('rejects a claim that cites a source the card does not list', () => {
    const card = cardWithField({
      term: 'Licence',
      value: 'CC BY',
      sourceIds: ['missing'],
      needsVerification: false,
    })

    const result = dataCardSchema.safeParse(card)
    expect(result.success).toBe(false)
    expect(result.error?.issues[0]?.message).toContain('unknown source "missing"')
  })
})
