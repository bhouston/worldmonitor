/**
 * Public, display-only links. Never copy account, referral or checkout parameters.
 * @ensures path: result.startsWith("/pro?billing=" + billing + "&review=")
 */
export function planReviewPath(tierKey: string, billing: 'monthly' | 'annual'): string {
  return `/pro?billing=${billing}&review=${encodeURIComponent(tierKey)}`;
}
