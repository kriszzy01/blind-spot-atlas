import { describe, expect, it } from 'vitest'
import { buildGbifDataCard } from '@/features/layers/gbif-data-card'
import { gbifManifest } from '@/features/layers/gbif-records'
import type { GbifManifest } from '@/features/layers/gbif-records-schema'

const plainSpaces = (text: string) => text.replace(/ /g, ' ')

/** A two-window snapshot: a full August window and a November one cut short at the fetch day. */
const manifest: GbifManifest = {
  ...gbifManifest,
  generatedAt: '2026-11-19T12:00:00.000Z',
  windowHalfDays: 15,
  windows: [
    {
      sceneId: 'august',
      firstDay: '2026-07-24',
      lastDay: '2026-08-23',
      recordCount: 12,
      preciseRecordCount: 8,
      unknownUncertaintyCount: 2,
      cells: [
        {
          column: 3,
          row: 4,
          recordCount: 10,
          preciseRecordCount: 7,
          topSpecies: [['Turdus merula', 4]],
          otherSpeciesCount: 3,
          unidentifiedCount: 1,
          recordCountByDatasetKey: { 'obs-org': 8, inat: 2 },
        },
        {
          column: 5,
          row: 6,
          recordCount: 2,
          preciseRecordCount: 1,
          topSpecies: [['Parus major', 2]],
          otherSpeciesCount: 0,
          unidentifiedCount: 0,
          recordCountByDatasetKey: { 'obs-org': 1, inat: 1 },
        },
      ],
      recordCountByDatasetKey: { 'obs-org': 9, inat: 3 },
      recordCountByLicence: { CC0_1_0: 1, CC_BY_4_0: 2, CC_BY_NC_4_0: 9, other: 0 },
    },
    {
      sceneId: 'november',
      firstDay: '2026-10-31',
      lastDay: '2026-11-19',
      recordCount: 0,
      preciseRecordCount: 0,
      unknownUncertaintyCount: 0,
      cells: [],
      recordCountByDatasetKey: {},
      recordCountByLicence: { CC0_1_0: 0, CC_BY_4_0: 0, CC_BY_NC_4_0: 0, other: 0 },
    },
  ],
  datasets: [
    {
      datasetKey: 'obs-org',
      title: 'Observation.org',
      citation: 'Observation.org (2026). Accessed via GBIF.org on 2026-11-19.',
      licence: 'CC_BY_NC_4_0',
      pageUrl: 'https://www.gbif.org/dataset/obs-org',
    },
    {
      datasetKey: 'inat',
      title: 'iNaturalist',
      citation: 'iNaturalist (2026). Accessed via GBIF.org on 2026-11-19.',
      licence: 'CC_BY_NC_4_0',
      pageUrl: 'https://www.gbif.org/dataset/inat',
    },
  ],
}

const august = { sceneId: 'august', acquiredAt: '2026-08-08T10:26:10.329Z' }
const november = { sceneId: 'november', acquiredAt: '2026-11-15T10:16:18.376Z' }

describe('buildGbifDataCard', () => {
  const dataCard = buildGbifDataCard(manifest, august)
  const field = (term: string) =>
    plainSpaces(dataCard.fields.find((each) => each.term === term)?.value ?? '')

  it('cites a source for every claim, with nothing left unverified', () => {
    expect(dataCard.fields.filter((each) => each.needsVerification)).toEqual([])
    for (const each of dataCard.fields) {
      expect(each.sourceIds.length).toBeGreaterThan(0)
    }
  })

  it('leads with how few squares hold a record, and what an empty one means', () => {
    expect(field('Squares')).toMatch(
      /^2 of the study area's [\d,]+ 100 m squares \(0%\) hold a record\./,
    )
    expect(field('Squares')).toContain('not that nothing lives there')
  })

  it('cites observer bias to Hughes et al. 2021', () => {
    expect(dataCard.fields.find((each) => each.term === 'Known biases')?.sourceIds).toEqual([
      'hughes-2021',
    ])
  })

  it('explains the publishing delay and the tree register left out', () => {
    expect(field('Arrives late')).toMatch(
      /^records reach GBIF after they are made: 2026 so far has/,
    )
    expect(field('Left out')).toContain('not where people looked')
  })

  it('shows the licence breakdown, flags non-commercial records and credits GBIF.org', () => {
    expect(field('Licence')).toBe(
      '1 CC0, 2 CC BY 4.0, 9 CC BY-NC 4.0. CC BY-NC records may not be used commercially. Credit GBIF.org (accessed 19 Nov 2026) and each dataset, as cited',
    )
  })

  it("cites each main dataset with GBIF's default citation", () => {
    expect(dataCard.sources.find((source) => source.id === 'obs-org')).toEqual({
      id: 'obs-org',
      label: 'Observation.org (2026). Accessed via GBIF.org on 2026-11-19.',
      url: 'https://www.gbif.org/dataset/obs-org',
    })
    expect(field('Datasets')).toBe('Observation.org (9), iNaturalist (3)')
  })

  it('says when the window stops at the fetch day', () => {
    const novemberCard = buildGbifDataCard(manifest, november)
    expect(
      plainSpaces(novemberCard.fields.find((each) => each.term === 'This image')?.value ?? ''),
    ).toContain('stopping at the fetch day, as later days had not happened yet')
  })

  it('builds from the committed snapshot for every image it covers', () => {
    for (const window of gbifManifest.windows) {
      expect(() =>
        buildGbifDataCard(gbifManifest, {
          sceneId: window.sceneId,
          acquiredAt: `${window.firstDay}T10:00:00.000Z`,
        }),
      ).not.toThrow()
    }
  })
})
