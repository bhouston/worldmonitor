/**
 * Hotspot escalation scoring core.
 *
 * Pure, dependency-free computation shared by the browser dashboard
 * (src/services/hotspot-escalation.ts) and server-side (Edge/MCP) callers.
 * Every function here is a total function of its arguments: no module state,
 * no ambient clock — callers inject `now`.
 *
 * Scoring shape: the four components are each normalized to 0-100, weighted
 * into a raw 0-100 composite, mapped onto the published 1-5 escalation scale,
 * then blended 30/70 with the hotspot's curated static baseline.
 */

import { INTEL_HOTSPOTS } from './geo-data';
import type { Hotspot, EscalationTrend } from './geo-data';
import { haversineKm } from './geo-distance';

export type { Hotspot, EscalationTrend } from './geo-data';
export { haversineKm } from './geo-distance';

export const COMPONENT_WEIGHTS = Object.freeze({
  news: 0.35,
  cii: 0.25,
  geo: 0.25,
  military: 0.15,
});

export const SIGNAL_COOLDOWN_MS = 2 * 60 * 60 * 1000;
export const HISTORY_WINDOW_MS = 24 * 60 * 60 * 1000;
export const MAX_HISTORY_POINTS = 48;

export interface EscalationComponents {
  newsActivity: number;
  ciiContribution: number;
  geoConvergence: number;
  militaryActivity: number;
}

export interface EscalationInputs {
  newsMatches: number;
  hasBreaking: boolean;
  newsVelocity: number;
  ciiScore: number | null;
  geoAlertScore: number;
  geoAlertTypes: number;
  flightsNearby: number;
  vesselsNearby: number;
}

export interface EscalationHistoryPoint {
  timestamp: number;
  score: number;
}

export interface DynamicEscalationScore {
  hotspotId: string;
  staticBaseline: number;
  dynamicScore: number;
  combinedScore: number;
  trend: EscalationTrend;
  components: EscalationComponents;
  history: EscalationHistoryPoint[];
  lastUpdated: Date;
}

export interface EscalationSignalReason {
  type: 'threshold_crossed' | 'rapid_increase' | 'critical_reached';
  oldScore: number;
  newScore: number;
  threshold?: number;
}

/** Minimum shape needed to score a hotspot — anything positioned with a baseline. */
export interface ScorableHotspot {
  id: string;
  lat: number;
  lon: number;
  escalationScore?: number;
}

/** Minimum shape needed for proximity counting. */
export interface GeoPoint {
  lat: number;
  lon: number;
}

/**
 * @ensures given: implies(hotspot.escalationScore !== undefined && !Number.isNaN(hotspot.escalationScore), result === hotspot.escalationScore)
 * @ensures missing: implies(hotspot.escalationScore === undefined, result === 3)
 */
export function getStaticBaseline(hotspot: { escalationScore?: number }): number {
  return hotspot.escalationScore ?? 3;
}

/**
 * @requires matches >= 0 && velocity >= 0
 * @ensures range: result >= 0 && result <= 100
 * @ensures breaking: implies(hasBreaking, result >= 30)
 * @ensures quiet: implies(matches === 0 && !hasBreaking && velocity === 0, result === 0)
 */
export function normalizeNewsActivity(matches: number, hasBreaking: boolean, velocity: number): number {
  return Math.min(100, matches * 15 + (hasBreaking ? 30 : 0) + velocity * 5);
}

/**
 * @ensures given: implies(score !== null && !Number.isNaN(score), result === score)
 * @ensures missing: implies(score === null, result === 30)
 */
export function normalizeCII(score: number | null): number {
  return score ?? 30;
}

/**
 * @requires alertScore >= 0 && alertTypes >= 0
 * @ensures range: result >= 0 && result <= 100
 * @ensures noAlert: implies(alertScore === 0, result === 0)
 * @ensures atLeastScore: implies(alertScore <= 100, result >= alertScore)
 */
export function normalizeGeo(alertScore: number, alertTypes: number): number {
  if (alertScore === 0) return 0;
  return Math.min(100, alertScore + alertTypes * 10);
}

/**
 * @requires flights >= 0 && vessels >= 0
 * @ensures range: result >= 0 && result <= 100
 * @ensures none: implies(flights === 0 && vessels === 0, result === 0)
 * @ensures full: implies(flights >= 10, result === 100)
 */
export function normalizeMilitary(flights: number, vessels: number): number {
  return Math.min(100, flights * 10 + vessels * 15);
}

/**
 * @requires inputs.newsMatches >= 0 && inputs.newsVelocity >= 0 && inputs.geoAlertScore >= 0 && inputs.geoAlertTypes >= 0 && inputs.flightsNearby >= 0 && inputs.vesselsNearby >= 0
 * @ensures range: result.newsActivity >= 0 && result.newsActivity <= 100 && result.geoConvergence >= 0 && result.geoConvergence <= 100 && result.militaryActivity >= 0 && result.militaryActivity <= 100
 * @ensures noIndex: implies(inputs.ciiScore === null, result.ciiContribution === 30)
 */
export function computeComponents(inputs: EscalationInputs): EscalationComponents {
  return {
    newsActivity: normalizeNewsActivity(inputs.newsMatches, inputs.hasBreaking, inputs.newsVelocity),
    ciiContribution: normalizeCII(inputs.ciiScore),
    geoConvergence: normalizeGeo(inputs.geoAlertScore, inputs.geoAlertTypes),
    militaryActivity: normalizeMilitary(inputs.flightsNearby, inputs.vesselsNearby),
  };
}

/**
 * @requires components.newsActivity >= 0 && components.newsActivity <= 100 && components.ciiContribution >= 0 && components.ciiContribution <= 100 && components.geoConvergence >= 0 && components.geoConvergence <= 100 && components.militaryActivity >= 0 && components.militaryActivity <= 100
 * @ensures nonNegative: result >= 0
 * @ensures bounded: result <= 100.000001
 * @ensures quiet: implies(components.newsActivity === 0 && components.ciiContribution === 0 && components.geoConvergence === 0 && components.militaryActivity === 0, result === 0)
 */
export function calculateDynamicRaw(components: EscalationComponents): number {
  return (
    components.newsActivity * COMPONENT_WEIGHTS.news +
    components.ciiContribution * COMPONENT_WEIGHTS.cii +
    components.geoConvergence * COMPONENT_WEIGHTS.geo +
    components.militaryActivity * COMPONENT_WEIGHTS.military
  );
}

/**
 * @requires raw >= 0 && raw <= 100
 * @ensures range: result >= 1 && result <= 5
 * @ensures ends: implies(raw === 0, result === 1) && implies(raw === 100, result === 5)
 */
export function rawToScore(raw: number): number {
  return 1 + (raw / 100) * 4;
}

/**
 * @requires staticBaseline >= 1 && staticBaseline <= 5 && dynamicScore >= 1 && dynamicScore <= 5
 * @ensures range: result >= 0.99 && result <= 5.01
 */
export function blendScores(staticBaseline: number, dynamicScore: number): number {
  return staticBaseline * 0.3 + dynamicScore * 0.7;
}

/**
 * @ensures bounded: result.length <= 48 && result.length <= history.length
 * @ensures inWindow: result.every((point) => point.timestamp >= now - 24 * 60 * 60 * 1000)
 */
export function pruneHistory(history: EscalationHistoryPoint[], now: number): EscalationHistoryPoint[] {
  const cutoff = now - HISTORY_WINDOW_MS;
  const pruned = history.filter(h => h.timestamp >= cutoff);
  if (pruned.length > MAX_HISTORY_POINTS) {
    return pruned.slice(-MAX_HISTORY_POINTS);
  }
  return pruned;
}

/** @ensures tooShort: implies(history.length < 3, result === "stable") */
export function detectTrend(history: EscalationHistoryPoint[]): EscalationTrend {
  if (history.length < 3) return 'stable';

  let sumX = 0, sumY = 0, sumXY = 0, sumX2 = 0;
  let validCount = 0;

  for (let i = 0; i < history.length; i++) {
    const entry = history[i];
    if (!entry) continue;
    sumX += validCount;
    sumY += entry.score;
    sumXY += validCount * entry.score;
    sumX2 += validCount * validCount;
    validCount++;
  }

  if (validCount < 3) return 'stable';

  const denominator = validCount * sumX2 - sumX * sumX;
  if (denominator === 0) return 'stable';

  const slope = (validCount * sumXY - sumX * sumY) / denominator;

  if (slope > 0.1) return 'escalating';
  if (slope < -0.1) return 'de-escalating';
  return 'stable';
}

export interface ComputeEscalationOptions {
  /** Timestamp for this observation. Injected so scoring is deterministic. */
  now: number;
  /** Prior history for this hotspot, if any. Never mutated. */
  previousHistory?: EscalationHistoryPoint[];
}

export function computeEscalationScore(
  hotspot: ScorableHotspot,
  inputs: EscalationInputs,
  options: ComputeEscalationOptions,
): DynamicEscalationScore {
  const { now, previousHistory } = options;

  const staticBaseline = getStaticBaseline(hotspot);
  const components = computeComponents(inputs);

  const dynamicRaw = calculateDynamicRaw(components);
  const dynamicScore = rawToScore(dynamicRaw);
  const combinedScore = blendScores(staticBaseline, dynamicScore);

  const history = pruneHistory(previousHistory ?? [], now);
  history.push({ timestamp: now, score: combinedScore });

  return {
    hotspotId: hotspot.id,
    staticBaseline,
    dynamicScore: Math.round(dynamicScore * 10) / 10,
    combinedScore: Math.round(combinedScore * 10) / 10,
    trend: detectTrend(history),
    components,
    history,
    lastUpdated: new Date(now),
  };
}

export interface EvaluateSignalOptions {
  oldScore: number | null;
  newScore: number;
  /** When a signal was last emitted for this hotspot; 0 when never. */
  lastSignalAt: number;
  now: number;
}

/**
 * @ensures cooldown: implies(options.now - options.lastSignalAt < 2 * 60 * 60 * 1000, result === null)
 * @ensures firstScore: implies(options.oldScore === null, result === null)
 * @ensures scores: implies(result !== null, result.newScore === options.newScore && result.oldScore === options.oldScore)
 * @ensures critical: implies(result !== null && result.type === "critical_reached", options.newScore >= 4.5)
 * @ensures onlyUp: implies(result !== null, result.newScore > result.oldScore)
 */
export function evaluateEscalationSignal(options: EvaluateSignalOptions): EscalationSignalReason | null {
  const { oldScore, newScore, lastSignalAt, now } = options;

  if (now - lastSignalAt < SIGNAL_COOLDOWN_MS) return null;

  if (oldScore === null) return null;

  const oldInt = Math.floor(oldScore);
  const newInt = Math.floor(newScore);
  if (newInt > oldInt && newScore >= 2) {
    return { type: 'threshold_crossed', oldScore, newScore, threshold: newInt };
  }

  if (newScore - oldScore >= 0.5) {
    return { type: 'rapid_increase', oldScore, newScore };
  }

  if (newScore >= 4.5 && oldScore < 4.5) {
    return { type: 'critical_reached', oldScore, newScore };
  }

  return null;
}

/** @ensures tooShort: implies(history.length < 2, result === null) */
export function computeEscalationChange(
  history: EscalationHistoryPoint[],
  now: number,
): { change: number; start: number; end: number } | null {
  if (history.length < 2) return null;

  const h24Ago = now - HISTORY_WINDOW_MS;

  const oldestInWindow = history.find(h => h.timestamp >= h24Ago);
  const newest = history[history.length - 1];

  if (!oldestInWindow || !newest) return null;

  return {
    change: Math.round((newest.score - oldestInWindow.score) * 10) / 10,
    start: Math.round(oldestInWindow.score * 10) / 10,
    end: Math.round(newest.score * 10) / 10,
  };
}

export function countMilitaryNearHotspot(
  hotspot: GeoPoint,
  flights: GeoPoint[],
  vessels: GeoPoint[],
  radiusKm: number = 200,
): { flights: number; vessels: number } {
  let flightCount = 0;
  let vesselCount = 0;

  for (const f of flights) {
    if (haversineKm(hotspot.lat, hotspot.lon, f.lat, f.lon) <= radiusKm) {
      flightCount++;
    }
  }

  for (const v of vessels) {
    if (haversineKm(hotspot.lat, hotspot.lon, v.lat, v.lon) <= radiusKm) {
      vesselCount++;
    }
  }

  return { flights: flightCount, vessels: vesselCount };
}

/** Look up a curated hotspot by id. */
export function findHotspotById(hotspotId: string): Hotspot | undefined {
  return INTEL_HOTSPOTS.find(h => h.id === hotspotId);
}
