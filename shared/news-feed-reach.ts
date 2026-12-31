// A dependency-free module so both the catalog generator (shared/news-catalog.ts)
// and the server feed registry (server/worldmonitor/news/v1/_feeds.ts) apply one
// rule without either bundling the other's data.

/**
 * Match the digest language unless the catalog explicitly permits cross-language fetching.
 * @ensures sameLanguage: implies(feed.lang === language, result)
 * @ensures anyLanguage: implies(feed.lang === undefined, result)
 * @ensures permitted: implies(feed.strategicDefault === true || feed.fetchInAllLanguages === true, result)
 * @ensures restricted: implies(feed.lang === "fa" && language === "en" && feed.strategicDefault === undefined && feed.fetchInAllLanguages === undefined, !result)
 */
export function isServerFeedReachableForLanguage(
  feed: { lang?: string; strategicDefault?: boolean; fetchInAllLanguages?: boolean },
  language: string,
): boolean {
  return !feed.lang || feed.lang === language || !!feed.strategicDefault || !!feed.fetchInAllLanguages;
}
