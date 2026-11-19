import { gbifManifestSchema } from '@/features/layers/gbif-records-schema'
import gbifManifestJson from '../../data/gbif-records.json'

/** The committed GBIF snapshot, parsed up front for tests (the app loads it lazily). */
export const gbifManifest = gbifManifestSchema.parse(gbifManifestJson)
