/**
 * @ensures inRange: implies(result && typeof lat === "number" && typeof lon === "number", -90 <= lat && lat <= 90 && -180 <= lon && lon <= 180)
 * @ensures missing: implies(lat === null || lat === undefined || lon === null || lon === undefined, !result)
 * @ensures nullIsland: implies(lat === 0 && lon === 0, !result)
 * @ensures aRealPlace: implies(typeof lat === "number" && typeof lon === "number" && lat >= -90 && lat <= 90 && lon >= -180 && lon <= 180 && lat !== 0, result)
 */
export function hasPlottableCoords(
  lat: number | null | undefined,
  lon: number | null | undefined,
): boolean {
  return (
    typeof lat === 'number' &&
    typeof lon === 'number' &&
    Number.isFinite(lat) &&
    Number.isFinite(lon) &&
    lat >= -90 &&
    lat <= 90 &&
    lon >= -180 &&
    lon <= 180 &&
    (lat !== 0 || lon !== 0)
  );
}
