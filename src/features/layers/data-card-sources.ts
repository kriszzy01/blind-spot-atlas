import type { DataCardSource } from '@/features/layers/data-card-schema'

/**
 * Primary sources read and checked on 17 Nov 2026, shared by the data cards so every card
 * cites the same record for the same claim.
 */
export const VERIFIED_SOURCES = {
  /** States the required notice, "Contains modified Copernicus Sentinel data [Year]". */
  copernicusLegalNotice: {
    id: 'copernicus-legal-notice',
    label: 'Legal notice on the use of Copernicus Sentinel Data and Service Information (EU)',
    url: 'https://sentinels.copernicus.eu/documents/247904/690755/Sentinel_Data_Legal_Notice',
  },
  /** Table 3, scene classification values 0–11. */
  sentinel2SclClasses: {
    id: 'scl-classes',
    label: 'SentiWiki, Sentinel-2 processing: scene classification values (Copernicus)',
    url: 'https://sentiwiki.copernicus.eu/web/s2-processing',
  },
  /** Credit line template and the public-domain statement. */
  usgsDataCitation: {
    id: 'usgs-citation',
    label: 'USGS EROS: data citation and public-domain status',
    url: 'https://www.usgs.gov/centers/eros/data-citation',
  },
  /** QA_PIXEL bit definitions for Landsat 8-9 OLI/TIRS. */
  landsatQaPixelBits: {
    id: 'qa-bits',
    label: 'USGS: Landsat Collection 2 quality assessment bands (QA_PIXEL bits)',
    url: 'https://www.usgs.gov/landsat-missions/landsat-collection-2-quality-assessment-bands',
  },
} as const satisfies Record<string, DataCardSource>

const MILLISECONDS_PER_DAY = 24 * 60 * 60 * 1000
const AVERAGE_DAYS_PER_MONTH = 30.44

/** How often a sensor passed over the demo area, measured from the build-time search. */
export function describePassRate(search: {
  searchPeriod: { start: string; end: string }
  scenesCoveringArea: number
}): string {
  const periodDays =
    (Date.parse(search.searchPeriod.end) - Date.parse(search.searchPeriod.start)) /
    MILLISECONDS_PER_DAY
  const periodMonths = Math.round(periodDays / AVERAGE_DAYS_PER_MONTH)
  const daysBetweenPasses = periodDays / search.scenesCoveringArea
  return `${search.scenesCoveringArea} over this area in the last ${periodMonths} months (~every ${daysBetweenPasses.toFixed(1)} days)`
}

/**
 * The Copernicus notice when data has been adapted, as our layers do (bands composited and
 * rescaled). The notice doesn't define [Year]; we read it as the acquisition year.
 */
export function copernicusModifiedNotice(acquiredAt: string): string {
  return `Contains modified Copernicus Sentinel data ${new Date(acquiredAt).getUTCFullYear()}`
}

/** USGS's requested credit for a Landsat image, e.g. "Landsat 8 image courtesy of the U.S. Geological Survey". */
export function usgsImageCredit(satelliteName: string): string {
  return `${satelliteName} image courtesy of the U.S. Geological Survey`
}
