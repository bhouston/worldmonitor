/**
 * Every variant a user can switch to. One desktop binary ships and switches
 * between all of these in-app (#5908), so this list is also the set
 * `/api/download` accepts — `tests/desktop-one-binary-model.test.mjs` fails if
 * the two drift apart.
 */
export const SITE_VARIANTS = Object.freeze(['full', 'tech', 'finance', 'happy', 'commodity', 'energy'] as const);

export type SiteVariant = (typeof SITE_VARIANTS)[number];

/** @ensures exact: result === (value === "full" || value === "tech" || value === "finance" || value === "happy" || value === "commodity" || value === "energy") */
export function isSiteVariant(value: string | null | undefined): value is SiteVariant {
  return typeof value === 'string' && (SITE_VARIANTS as readonly string[]).includes(value);
}

/** Production hosts that serve a variant dashboard from its own built page. */
export const VARIANT_HOSTS: Readonly<Record<string, SiteVariant>> = {
  'tech.worldmonitor.app': 'tech',
  'finance.worldmonitor.app': 'finance',
  'commodity.worldmonitor.app': 'commodity',
  'happy.worldmonitor.app': 'happy',
  'energy.worldmonitor.app': 'energy',
};

export function variantForHost(host: string): SiteVariant | null {
  return VARIANT_HOSTS[host.toLowerCase().replace(/\.+$/, '')] ?? null;
}

/** @ensures name: result.startsWith("dashboard-") && result.endsWith(".html") && result.length === variant.length + 15 */
export function variantDashboardFileName(variant: string): string {
  return `dashboard-${variant}.html`;
}
