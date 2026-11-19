import { describe, expect, it } from 'vitest'
import { DEMO_BBOX } from '../src/app/config.ts'
import {
  cellBounds,
  cellOf,
  gridSize,
  licenceFromUrl,
} from '../src/features/layers/gbif-records-schema.ts'
import {
  type GbifOccurrence,
  studyAreaPolygon,
  summariseCell,
  summariseWindow,
  windowAround,
} from './gbif-records.ts'

const [west, south, east, north] = DEMO_BBOX

function makeOccurrence(overrides: Partial<GbifOccurrence> = {}): GbifOccurrence {
  return {
    decimalLongitude: west + 0.0001,
    decimalLatitude: south + 0.0001,
    coordinateUncertaintyInMeters: 10,
    datasetKey: 'ebird',
    license: 'http://creativecommons.org/licenses/by/4.0/legalcode',
    ...overrides,
  }
}

describe('the 100 m grid', () => {
  it('covers the study area (about 4.1 × 3.3 km) in whole squares', () => {
    expect(gridSize(DEMO_BBOX, 100)).toEqual({ columnCount: 41, rowCount: 34 })
  })

  it('puts a point in its square and gives the square back as edges', () => {
    const cell = cellOf([west + 0.0001, south + 0.0001], DEMO_BBOX, 100)
    expect(cell).toEqual([0, 0])
    const [cellWest, cellSouth, cellEast, cellNorth] = cellBounds(0, 0, DEMO_BBOX, 100)
    expect(cellWest).toBe(west)
    expect(cellSouth).toBe(south)
    expect(cellEast - cellWest).toBeCloseTo(
      100 / (111_319.5 * Math.cos((52.475 * Math.PI) / 180)),
      6,
    )
    expect(cellNorth - cellSouth).toBeCloseTo(100 / 111_319.5, 6)
  })

  it('keeps the far edges in the last square and refuses points outside', () => {
    const { columnCount, rowCount } = gridSize(DEMO_BBOX, 100)
    expect(cellOf([east, north], DEMO_BBOX, 100)).toEqual([columnCount - 1, rowCount - 1])
    expect(cellOf([east + 0.001, north], DEMO_BBOX, 100)).toBeNull()
  })
})

describe('licenceFromUrl', () => {
  it('reads the three GBIF licences from their URLs', () => {
    expect(licenceFromUrl('http://creativecommons.org/licenses/by-nc/4.0/legalcode')).toBe(
      'CC_BY_NC_4_0',
    )
    expect(licenceFromUrl('http://creativecommons.org/publicdomain/zero/1.0/legalcode')).toBe(
      'CC0_1_0',
    )
    expect(licenceFromUrl('http://creativecommons.org/licenses/by/4.0/legalcode')).toBe('CC_BY_4_0')
    expect(licenceFromUrl(null)).toBe('other')
  })
})

describe('windowAround', () => {
  it('runs 15 days either side of the image day', () => {
    expect(windowAround('2026-08-08T10:26:10Z', new Date('2026-11-19T12:00:00Z'))).toEqual({
      firstDay: '2026-07-24',
      lastDay: '2026-08-23',
    })
  })

  it('stops at the fetch day: later days have not happened yet', () => {
    expect(windowAround('2026-11-15T10:16:18Z', new Date('2026-11-19T12:00:00Z'))).toEqual({
      firstDay: '2026-10-31',
      lastDay: '2026-11-19',
    })
  })
})

describe('summariseWindow', () => {
  it('counts records per square, by precision, dataset and licence', () => {
    const summary = summariseWindow('scene', { firstDay: '2026-07-24', lastDay: '2026-08-23' }, [
      makeOccurrence(),
      makeOccurrence({ coordinateUncertaintyInMeters: 500 }),
      makeOccurrence({
        coordinateUncertaintyInMeters: null,
        datasetKey: 'inat',
        license: 'http://creativecommons.org/licenses/by-nc/4.0/legalcode',
        decimalLongitude: east - 0.0001,
      }),
    ])
    expect(summary.recordCount).toBe(3)
    expect(summary.preciseRecordCount).toBe(1)
    expect(summary.unknownUncertaintyCount).toBe(1)
    expect(summary.cells.map(({ column, row, recordCount }) => [column, row, recordCount])).toEqual(
      [
        [0, 0, 2],
        [40, 0, 1],
      ],
    )
    expect(summary.recordCountByDatasetKey).toEqual({ ebird: 2, inat: 1 })
    expect(summary.recordCountByLicence).toEqual({
      CC0_1_0: 0,
      CC_BY_4_0: 2,
      CC_BY_NC_4_0: 1,
      other: 0,
    })
  })

  it('records an empty window as a valid finding', () => {
    const summary = summariseWindow('scene', { firstDay: '2026-11-01', lastDay: '2026-11-19' }, [])
    expect(summary.recordCount).toBe(0)
    expect(summary.cells).toEqual([])
  })
})

describe('summariseCell', () => {
  it('names the most-recorded species first, counts the rest and the unidentified', () => {
    const cell = summariseCell(3, 4, [
      makeOccurrence({ species: 'Turdus merula' }),
      makeOccurrence({ species: 'Turdus merula' }),
      makeOccurrence({ species: 'Passer domesticus' }),
      makeOccurrence({ species: 'Parus major' }),
      makeOccurrence({ species: 'Columba palumbus' }),
      makeOccurrence({ species: 'Erithacus rubecula', coordinateUncertaintyInMeters: 400 }),
      makeOccurrence({ species: null, datasetKey: 'inat' }),
    ])
    expect(cell).toEqual({
      column: 3,
      row: 4,
      recordCount: 7,
      preciseRecordCount: 6,
      topSpecies: [
        ['Turdus merula', 2],
        ['Columba palumbus', 1],
        ['Erithacus rubecula', 1],
        ['Parus major', 1],
      ],
      otherSpeciesCount: 1,
      unidentifiedCount: 1,
      recordCountByDatasetKey: { ebird: 6, inat: 1 },
    })
  })
})

describe('studyAreaPolygon', () => {
  it('writes the study area as a closed WKT ring', () => {
    expect(studyAreaPolygon(DEMO_BBOX)).toBe(
      `POLYGON((${west} ${south},${east} ${south},${east} ${north},${west} ${north},${west} ${south}))`,
    )
  })
})
