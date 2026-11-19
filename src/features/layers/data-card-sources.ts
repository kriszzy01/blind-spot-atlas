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
  // Read and checked on 19 Nov 2026.
  /** Fields of a location: isMonitor, sensors and their parameters, licences, coordinates. */
  openAqLocations: {
    id: 'openaq-locations',
    label: 'OpenAQ docs: Locations (fields of a v3 location)',
    url: 'https://docs.openaq.org/resources/locations',
  },
  /** "users must acknowledge the original source(s)"; attribution to OpenAQ is also required. */
  openAqTerms: {
    id: 'openaq-terms',
    label: 'OpenAQ Terms of Use: licensing varies by source; credit OpenAQ and each source',
    url: 'https://docs.openaq.org/about/terms',
  },
  /** "a time stamp for an hourly measurement 03:00 represents the data from 02:00 until 02:59". */
  openAqDatesAndTimes: {
    id: 'openaq-datetimes',
    label: 'OpenAQ docs: dates and datetimes (hours are stamped at their end)',
    url: 'https://docs.openaq.org/using-the-api/dates-datetimes',
  },
  /** GET /v3/sensors/{id}/hours: precomputed hourly averages by sensor. */
  openAqSensorHours: {
    id: 'openaq-sensor-hours',
    label: 'OpenAQ API: hourly measurements by sensor (/v3/sensors/{id}/hours)',
    url: 'https://docs.openaq.org/api/operations/sensor_hourly_measurements_get_v3_sensors__sensors_id__hours_get',
  },
  /** Overview: sensor data quality "is highly variable"; sensors won't meet regulatory needs. */
  epaSensorPerformance: {
    id: 'epa-sensor-performance',
    label: 'US EPA Air Sensor Toolbox: air sensor performance targets and testing protocols',
    url: 'https://www.epa.gov/air-sensor-toolbox/air-sensor-performance-targets-and-testing-protocols',
  },
  /** Abstract: biases "related to taxonomy, accessibility, ecotype and data type". */
  samplingBiasHughes2021: {
    id: 'hughes-2021',
    label: 'Hughes et al. (2021), Sampling biases shape our view of the natural world. Ecography',
    url: 'https://doi.org/10.1111/ecog.05926',
  },
  /** "users who download data agree to cite a DOI": DOIs belong to downloads, not API use. */
  gbifCitation: {
    id: 'gbif-citation',
    label: 'GBIF technical documentation: citation (DOIs are for downloads)',
    url: 'https://techdocs.gbif.org/en/data-use/citation',
  },
  /** Occurrence search: filters, fields and licences per record. */
  gbifOccurrenceApi: {
    id: 'gbif-occurrence-api',
    label: 'GBIF API: occurrence search',
    url: 'https://techdocs.gbif.org/en/openapi/v1/occurrence',
  },
  /** Annex III B 1 (b) and (c): the area a sampling point should represent, by site type. */
  euSamplingPointSiting: {
    id: 'eu-siting',
    label: 'Directive 2008/50/EC, Annex III B: macroscale siting of sampling points (as adopted)',
    url: 'https://www.legislation.gov.uk/eudr/2008/50/annex/III/adopted',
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
