/**
 * Country-level reverse-geocode cache identity (#7279).
 *
 * Nominatim is queried at the caller's exact coordinate (zoom=3), so the Redis
 * key must not span a cell large enough to sit on both sides of a land border.
 * 0.001° is about 111 m at the equator — fine enough for a country answer,
 * coarse enough that repeat clicks still coalesce. Ocean and Antarctic misses
 * use the same key so empty cells are not 100% provider passthrough.
 *
 * The gateway RPC and the browser memoization import this helper. The legacy
 * Edge route cannot import `../shared/` (AGENTS.md), so `api/_geocode-cache-key.js`
 * mirrors it; tests/reverse-geocode-cache-contract.test.mts fails if they drift.
 */
export const GEOCODE_CACHE_DECIMALS = 3;

/**
 * @param {number} lat
 * @param {number} lon
 * @requires Math.abs(lat) <= 90 && Math.abs(lon) <= 180
 * @ensures oneCell: implies(lat === 51.5 && lon === 0.0002, result === "51.500,0.000")
 * @ensures separator: result.includes(",")
 */
export function geocodeCacheCell(lat, lon) {
  return `${Number(lat).toFixed(GEOCODE_CACHE_DECIMALS)},${Number(lon).toFixed(GEOCODE_CACHE_DECIMALS)}`;
}

/**
 * @param {number} lat
 * @param {number} lon
 * @requires Math.abs(lat) <= 90 && Math.abs(lon) <= 180
 * @ensures key: result.startsWith("geocode:")
 */
export function geocodeCacheKey(lat, lon) {
  return `geocode:${geocodeCacheCell(lat, lon)}`;
}
