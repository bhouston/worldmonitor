export const MISSION_PRESET_STORAGE_KEY = 'worldmonitor-mission-preset-v1';

export const MISSION_PRESET_IDS = Object.freeze([
  'crisis-desk',
  'supply-chain-risk',
  'energy-security',
  'osint-newsroom',
  'macro-market-watch',
  'tech-ai-watch',
  'good-news-explorer',
  'nq-day-trader',
  'country-watcher',
  'protective-travel',
] as const);

export type MissionPresetId = (typeof MISSION_PRESET_IDS)[number];


/**
 * @ensures same: result === null || result === value
 * @ensures known: implies(value === "crisis-desk" || value === "supply-chain-risk" || value === "protective-travel", result === value)
 * @ensures unknown: implies(typeof value !== "string" || value === "", result === null)
 */
export function parseMissionPresetId(value: unknown): MissionPresetId | null {
  return typeof value === 'string' && (MISSION_PRESET_IDS as readonly string[]).includes(value)
    ? value as MissionPresetId
    : null;
}
