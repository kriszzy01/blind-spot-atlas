import { type DataCardContent, dataCardSchema } from '@/features/layers/data-card-schema'
import { VERIFIED_SOURCES } from '@/features/layers/data-card-sources'
import {
  formatCount,
  formatWindowDays,
  gbifLicenceLabels,
  gbifSquareCount,
  gbifWindowFor,
  isWindowCutShort,
  squaresWithRecordsPercent,
} from '@/features/layers/gbif-records'
import { type GbifManifest, gbifLicences } from '@/features/layers/gbif-records-schema'
import type { StationsImage } from '@/features/layers/openaq-stations'
import { formatSceneDate } from '@/features/layers/scene-format'

/** How many contributing datasets the card names and cites for one window. */
const CITED_DATASET_COUNT = 3

/**
 * The GBIF data card for the image on the timeline. It leads with what the records can't
 * show: how few squares hold one, that they show where people looked (cited), that recent
 * records arrive late, and what was left out. Every count comes from the build-time snapshot;
 * the credit is GBIF.org with the access date plus each main dataset's default citation.
 */
export function buildGbifDataCard(manifest: GbifManifest, image: StationsImage): DataCardContent {
  const window = gbifWindowFor(manifest, image.sceneId)
  const squareCount = gbifSquareCount(manifest)
  const squarePercent = squaresWithRecordsPercent(manifest, window)
  const accessDate = formatSceneDate(manifest.generatedAt)
  const cutShort = isWindowCutShort(manifest, window, image.acquiredAt)
  const { publishingDelay, excludedTreeRegister } = manifest
  const citedDatasets = Object.entries(window.recordCountByDatasetKey)
    .toSorted((first, second) => second[1] - first[1])
    .slice(0, CITED_DATASET_COUNT)
    .flatMap(([datasetKey, recordCount]) => {
      const dataset = manifest.datasets.find((each) => each.datasetKey === datasetKey)
      return dataset ? [{ ...dataset, recordCount }] : []
    })
  const otherDatasetCount =
    Object.keys(window.recordCountByDatasetKey).length - citedDatasets.length
  const licenceSummary = gbifLicences
    .filter((licence) => window.recordCountByLicence[licence] > 0)
    .map(
      (licence) =>
        `${formatCount(window.recordCountByLicence[licence])} ${gbifLicenceLabels[licence]}`,
    )
    .join(', ')
  const nonCommercialCount = window.recordCountByLicence.CC_BY_NC_4_0

  return dataCardSchema.parse({
    layerId: 'gbif',
    fields: [
      {
        term: 'Source',
        value: `GBIF occurrence search: human observations in the study area with coordinates and no geospatial issue, fetched ${accessDate}`,
        sourceIds: ['snapshot', VERIFIED_SOURCES.gbifOccurrenceApi.id],
        needsVerification: false,
      },
      {
        term: 'This image',
        value: `${formatCount(window.recordCount)} records from ${formatWindowDays(window)}: ${manifest.windowHalfDays} days either side of the image${cutShort ? ', stopping at the fetch day, as later days had not happened yet' : ''}. Records are not taken with the image; the window ties them to its season`,
        sourceIds: ['snapshot'],
        needsVerification: false,
      },
      {
        term: 'Squares',
        value: `${formatCount(window.cells.length)} of the study area's ${formatCount(squareCount)} ${manifest.cellMeters} m squares (${squarePercent}%) hold a record. An empty square means no one recorded there, not that nothing lives there`,
        sourceIds: ['snapshot'],
        needsVerification: false,
      },
      {
        term: 'Known biases',
        value: `records show where people looked, not where species are. A synthesis of 742 million records found biases “related to taxonomy, accessibility, ecotype and data type”, and that “citizen‐science only exacerbates biases”`,
        sourceIds: [VERIFIED_SOURCES.samplingBiasHughes2021.id],
        needsVerification: false,
      },
      {
        term: 'Arrives late',
        value: `records reach GBIF after they are made: ${publishingDelay.currentYear} so far has ${formatCount(publishingDelay.currentYearCount)} observations here, against ${formatCount(publishingDelay.previousYearCount)} for ${publishingDelay.previousYear}. Recent images look emptier than they were`,
        sourceIds: ['snapshot'],
        needsVerification: false,
      },
      {
        term: 'Precision',
        value: `${formatCount(window.preciseRecordCount)} of ${formatCount(window.recordCount)} records state a location within ${manifest.cellMeters} m; ${formatCount(window.unknownUncertaintyCount)} state none and the rest a wider one. A square shows where a record was placed, not exactly where it was made`,
        sourceIds: ['snapshot'],
        needsVerification: false,
      },
      {
        term: 'Left out',
        value: `${excludedTreeRegister.title} (${formatCount(excludedTreeRegister.recordCount)} records here): it lists the trees the city plants and maintains along its streets, not where people looked. Specimens and machine records are left out too`,
        sourceIds: ['tree-register', 'snapshot'],
        needsVerification: false,
      },
      {
        term: 'All years',
        value: `${formatCount(manifest.allYearsRecordCount)} observations here across all years; this window shows ${formatCount(window.recordCount)}`,
        sourceIds: ['snapshot'],
        needsVerification: false,
      },
      {
        term: 'Datasets',
        value:
          citedDatasets.length > 0
            ? `${citedDatasets.map((dataset) => `${dataset.title} (${formatCount(dataset.recordCount)})`).join(', ')}${otherDatasetCount > 0 ? `, and ${otherDatasetCount} more` : ''}`
            : 'none in this window',
        sourceIds:
          citedDatasets.length > 0
            ? citedDatasets.map((dataset) => dataset.datasetKey)
            : ['snapshot'],
        needsVerification: false,
      },
      {
        term: 'Licence',
        value: `${licenceSummary || 'no records'}${nonCommercialCount > 0 ? `. CC BY-NC records may not be used commercially` : ''}. Credit GBIF.org (accessed ${accessDate}) and each dataset, as cited`,
        sourceIds: ['snapshot', VERIFIED_SOURCES.gbifCitation.id],
        needsVerification: false,
      },
      {
        term: 'Cannot see',
        value: `wildlife no one recorded, anything outside the ${manifest.windowHalfDays * 2 + 1}-day window, or what a record's species is (the squares count records, not species)`,
        sourceIds: ['snapshot'],
        needsVerification: false,
      },
    ],
    sources: [
      {
        id: 'snapshot',
        label: `GBIF.org occurrence search, human observations in the study area, accessed ${accessDate} (build-time snapshot)`,
        url: `${manifest.apiUrl}/occurrence/search?basisOfRecord=${manifest.basisOfRecord}&hasCoordinate=true&hasGeospatialIssue=false&eventDate=${window.firstDay},${window.lastDay}&geometry=POLYGON((${manifest.studyArea[0]} ${manifest.studyArea[1]},${manifest.studyArea[2]} ${manifest.studyArea[1]},${manifest.studyArea[2]} ${manifest.studyArea[3]},${manifest.studyArea[0]} ${manifest.studyArea[3]},${manifest.studyArea[0]} ${manifest.studyArea[1]}))`.replaceAll(
          ' ',
          '%20',
        ),
      },
      // Each dataset's default citation, as GBIF gives it on the dataset page.
      ...citedDatasets.map((dataset) => ({
        id: dataset.datasetKey,
        label: dataset.citation,
        url: dataset.pageUrl,
      })),
      {
        id: 'tree-register',
        label: `${excludedTreeRegister.title} (GBIF dataset page)`,
        url: excludedTreeRegister.pageUrl,
      },
      VERIFIED_SOURCES.samplingBiasHughes2021,
      VERIFIED_SOURCES.gbifOccurrenceApi,
      VERIFIED_SOURCES.gbifCitation,
    ],
  })
}
