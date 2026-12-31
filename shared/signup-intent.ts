// Client-reported context for cohort reporting only. Never use it for access,
// prices or trial eligibility. Absence is distinct from a known generic opener.
const intents = ['workspace-save', 'follow', 'trial', 'plan', 'other'] as const;
export type SignupIntent = typeof intents[number];

/**
 * @ensures same: result === undefined || result === raw
 * @ensures known: implies(raw === "workspace-save" || raw === "follow" || raw === "trial" || raw === "plan" || raw === "other", result === raw)
 */
export function parseSignupIntent(raw: unknown): SignupIntent | undefined {
  return typeof raw === 'string' && (intents as readonly string[]).includes(raw) ? raw as SignupIntent : undefined;
}
