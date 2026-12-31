/** Application failures safe to return across the public checkout boundary. */
const PUBLIC_CHECKOUT_ERRORS = new Set([
  'CHECKOUT_FAILED',
  'CHECKOUT_TIMED_OUT',
  'INVALID_CHECKOUT_PRODUCT',
]);

/**
 * @ensures known: implies(value === "CHECKOUT_TIMED_OUT" || value === "INVALID_CHECKOUT_PRODUCT", result === value)
 * @ensures other: implies(typeof value !== "string" || value === "internal", result === "CHECKOUT_FAILED")
 */
export function publicCheckoutError(value: unknown): string {
  return typeof value === 'string' && PUBLIC_CHECKOUT_ERRORS.has(value)
    ? value
    : 'CHECKOUT_FAILED';
}
