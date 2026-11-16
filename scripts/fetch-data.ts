/**
 * Build-time data fetchers. Writes static manifests into data/.
 *
 * Step 3 adds:
 *  - STAC search (Earth Search for Sentinel-2, Planetary Computer for Landsat) → data/scenes.json
 *  - OpenAQ v3 stations (needs OPENAQ_API_KEY in .env, never shipped to the client)
 *    → data/openaq-stations.json
 */
console.info('data:fetch: no fetchers yet. They are added in Step 3.')
