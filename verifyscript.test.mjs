// Generated inputs for functions of World Monitor, most of which VerifyScript cannot verify.
// Run with: node --import tsx --test verifyscript.test.mjs
// These inputs are samples and prove nothing. `breaks` marks a property that the code is known to break.
import assert from 'node:assert/strict';
import test from 'node:test';
import { pathToFileURL } from 'node:url';
import { findCounterexample } from '@verifyscript/core';

const root = pathToFileURL(`${process.env.ROOT ?? import.meta.dirname}/`);
const load = (file) => import(new URL(file, root).href);
const { binomialTailAtLeast, poissonTailAtLeast } = await load('shared/company-monitoring-evaluation.ts');
const { decodeHtmlEntities } = await load('src/utils/html-entities.ts');
const { formatIntelBrief } = await load('src/utils/format-intel-brief.ts');
const { withoutOwnSourceSuffix } = await load('src/utils/headline-title.ts');
const { resolveLanguageTag } = await load('src/shared/language-tags.ts');
const { geocodeCacheCell } = await load('shared/geocode-cache-key.js');
const { encodeArc, decodeArc } = await load('shared/population-density-arcs.ts');
const { inRing } = await load('shared/population-density-geometry.ts');
const { haversineKm } = await load('shared/geo-distance.js');
const { parseCiiDailyPoints, buildCiiMovers } = await load('shared/cii-daily-history.ts');
const { computeKeywordSpikesFromStories } = await load('shared/keyword-spike-core.js');
const { countryTermIndex } = await load('shared/country-headline-match.ts');
const { entityAppearsInTitle, createFocalPoint } = await load('shared/analysis-focal-points.ts');
const { getEntityIndex } = await load('shared/entity-extraction-core.js');
const { GeoConvergenceEngine } = await load('shared/analysis-geo-convergence.ts');
const { buildDependencyGraph, calculateCascade } = await load('shared/analysis-infrastructure-cascade.ts');

const find = (input, property) => findCounterexample(input, property, { numRuns: 1000 });
const holds = (name, input, property) =>
  test(name, () => {
    const failure = find(input, property);
    assert.equal(failure, undefined, failure && JSON.stringify(failure.input));
  });
const breaks = (name, input, property) =>
  test(`known failure: ${name}`, (context) => {
    const failure = find(input, property);
    assert.ok(failure, 'no counterexample was found');
    context.diagnostic(JSON.stringify(failure.input));
  });

// Each generator takes integer(low, high), which returns a whole number in that range.
const int = (low, high) => (integer) => integer(low, high);
const num = (low, high) => (integer) => low + (high - low) * integer(0, 1_000_000) / 1_000_000;
const one = (...list) => (integer) => list[integer(0, list.length - 1)];
const list = (make, low, high) => (integer) => Array.from({ length: integer(low, high) }, () => make(integer));
const record = (fields) => (integer) => Object.fromEntries(Object.entries(fields).map(([key, make]) => [key, make(integer)]));

const latitude = num(-90, 90);
const longitude = num(-180, 180);
const word = one('alpha', 'beta', 'port', 'rates', 'grid', 'Bank', 'fall', 'open', 'İzmir', 'and');
const words = list(word, 1, 6);

// Probabilities
breaks('a likely count has a high binomial tail', record({ n: int(1, 1000), p: num(0.5, 0.95) }),
  ({ n, p }) => binomialTailAtLeast(n, 1, p) >= p - 1e-9);
breaks('a likely count has a high Poisson tail', record({ mean: num(1, 1500) }),
  ({ mean }) => poissonTailAtLeast(1, mean) >= 0.6);
holds('a small binomial tail is a probability that falls with the count',
  record({ n: int(1, 60), k: int(0, 59), p: num(0, 1) }),
  ({ n, k, p }) => {
    const [here, next] = [binomialTailAtLeast(n, Math.min(k, n), p), binomialTailAtLeast(n, Math.min(k + 1, n), p)];
    return here >= 0 && here <= 1 && next <= here + 1e-9;
  });

// Texts
holds('a text without & has no entities', (integer) => String.fromCharCode(...list(int(32, 1000), 0, 30)(integer)), (text) => text.includes('&') || decodeHtmlEntities(text) === text);
breaks('an unknown entity stays', record({ name: one('foo', 'bar', 'constructor', 'valueOf') }),
  ({ name }) => decodeHtmlEntities(`a &${name}; b`) === `a &${name}; b`);
breaks('bold words stay bold', record({ a: word, b: word, c: word }),
  ({ a, b, c }) => formatIntelBrief(`**${a}** ${b} **${c}**`).includes(`<strong>${a}</strong>`));
breaks('a headline loses the suffix of its own source', record({ title: words, source: words }),
  ({ title, source }) => withoutOwnSourceSuffix(`${title.join(' ')} - ${source.join(' ')}`, source.join(' ')) === title.join(' '));
holds('a found country term is at the reported position', record({ text: words, term: word }),
  ({ text, term }) => {
    const title = text.join(' ');
    const at = countryTermIndex(title, term);
    return at === -1 ? !text.includes(term) : title.slice(at, at + term.length).toLowerCase() === term.toLowerCase();
  });
holds('a language tag gives a supported language',
  record({ tag: list(one('zh', 'en', 'yue', 'Hant', 'HK', 'TW', '419', 'x', 'sr', 'Latn'), 1, 4) }),
  ({ tag }) => ['en', 'zh', 'zh-TW', 'sr'].includes(resolveLanguageTag(tag.join('-'), new Set(['en', 'zh', 'zh-TW', 'sr']))));

// Places
breaks('points that round to the same place share a cache cell', record({ lat: latitude, lon: num(-0.01, 0.01) }),
  ({ lat, lon }) => Number(lon.toFixed(3)) !== 0 || geocodeCacheCell(lat, lon) === geocodeCacheCell(lat, Math.abs(lon)));
holds('distances are symmetric and at most half the circumference',
  record({ a: latitude, b: longitude, c: latitude, d: longitude }),
  ({ a, b, c, d }) => {
    const distance = haversineKm(a, b, c, d);
    return distance >= 0 && distance <= 20016 && Math.abs(distance - haversineKm(c, d, a, b)) < 1e-6;
  });
const arc = list(list(int(-1e6, 1e6), 2, 2), 0, 20);
holds('an encoded arc decodes to the same points', arc, (points) => JSON.stringify(decodeArc(encodeArc(points))) === JSON.stringify(points));
holds('a point is in a rectangle when it is between the sides',
  record({ lon: longitude, lat: latitude, west: num(-180, 0), south: num(-90, 0), width: num(1, 90), height: num(1, 60) }),
  ({ lon, lat, west, south, width, height }) => {
    const [east, north] = [west + width, south + height];
    if ([west, east].includes(lon) || [south, north].includes(lat)) return true;
    const ring = [[west, south], [east, south], [east, north], [west, north], [west, south]];
    return inRing(lon, lat, ring) === (lon > west && lon < east && lat > south && lat < north);
  });

// Scores and trends
const DAY = 86_400_000;
const NOW = Date.UTC(2026, 5, 30, 12);
const point = record({ ago: int(-1, 40), s: num(-5, 105), v: one('v1', 'v2') });
const rowOf = ({ ago, s, v }) => {
  const t = NOW - ago * DAY;
  return JSON.stringify({ d: new Date(t).toISOString().slice(0, 10), v, s, u: 1, c: 1, m: 1, n: 1, t });
};
holds('daily points are valid, sorted and one for each day', list(point, 0, 12), (rows) => {
  const { points } = parseCiiDailyPoints(rows.map(rowOf), NOW);
  return points.every((p, i) => p.s >= 0 && p.s <= 100 && p.t <= NOW && (i === 0 || points[i - 1].d < p.d));
});
holds('movers changed by more than one point and come in order', list(list(point, 0, 5), 0, 10), (countries) => {
  const endpoints = new Map(countries.map((rows, i) => [`C${i}`, parseCiiDailyPoints(rows.map(rowOf), NOW).points]));
  const { risers, fallers } = buildCiiMovers(endpoints, 7, 'v1', NOW);
  return risers.length <= 5 && fallers.length <= 5
    && risers.every((r, i) => r.delta > 1 && (i === 0 || risers[i - 1].delta >= r.delta))
    && fallers.every((r, i) => r.delta < -1 && (i === 0 || fallers[i - 1].delta <= r.delta));
});
const story = record({ title: words, source: one('Reuters', 'AP', 'BBC'), ago: int(0, 48) });
holds('a spike has enough stories and sources', list(story, 0, 30), (stories) => {
  const spikes = computeKeywordSpikesFromStories(
    stories.map(({ title, source, ago }) => ({ title: title.join(' '), sources: [source], lastSeenMs: NOW - ago * 3_600_000 })),
    { nowMs: NOW, baselineDurationMs: 7 * DAY });
  return spikes.every((s, i) => s.count >= 5 && s.uniqueSources >= 2 && (i === 0 || spikes[i - 1].count >= s.count));
});
breaks('a company is in a title only as a word', record({ title: one('Boeing cuts output', 'Bank holds rates', 'Pineapple prices fall', 'Port opens') }),
  ({ title }) => entityAppearsInTitle('BA', title, getEntityIndex()) === /\b(boeing|ba)\b/i.test(title));
holds('a focal score is between 0 and 100',
  record({ count: int(0, 1000), confidence: num(0, 1), signals: list(record({ type: one('protest', 'internet_outage', 'active_strike'), severity: one('low', 'high'), strikeCount: int(0, 100) }), 0, 20) }),
  ({ count, confidence, signals }) => {
    const { focalScore } = createFocalPoint(
      { entityId: 'X', entityType: 'country', displayName: 'X', mentionCount: count, avgConfidence: confidence, clusterIds: [], topHeadlines: [] },
      { country: 'X', signals, signalTypes: new Set(signals.map((s) => s.type)), totalCount: signals.length, highSeverityCount: 0 }, 'X');
    return focalScore >= 0 && focalScore <= 100;
  });
holds('an alert has at least three kinds of events of one cell',
  list(record({ lat: num(0, 3), lon: num(0, 3), type: one('protest', 'military_flight', 'military_vessel', 'earthquake') }), 0, 30),
  (events) => {
    const engine = new GeoConvergenceEngine({ now: () => NOW });
    for (const { lat, lon, type } of events) engine.ingest(lat, lon, type, NOW);
    return engine.detect(new Set()).every((alert) => {
      const cell = events.filter((e) => Math.floor(e.lat) + 0.5 === alert.lat && Math.floor(e.lon) + 0.5 === alert.lon);
      return alert.types.length >= 3 && alert.totalEvents === cell.length && alert.score <= 100;
    });
  });
holds('a weaker disruption never affects more capacity',
  record({ shares: list(num(0, 1), 1, 5), level: num(0, 1) }),
  ({ shares, level }) => {
    const cables = [{ id: 'a', name: 'A', countriesServed: shares.map((capacityShare, i) => ({ country: `Q${i}`, capacityShare })) }];
    const graph = buildDependencyGraph({ cables, waterways: [], pipelines: [], ports: [] });
    const capacity = (d) => new Map(calculateCascade(graph, 'cable:a', d).countriesAffected.map((c) => [c.country, c.affectedCapacity]));
    const [weak, full] = [capacity(level), capacity(1)];
    return [...weak].every(([country, value]) => value >= 0 && value <= 1 && value <= (full.get(country) ?? 0) + 1e-9);
  });
