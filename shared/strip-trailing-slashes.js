/**
 * A value that is only slashes stays "/".
 * @param {string} value
 * @ensures aPrefix: value.startsWith(result)
 * @ensures noSlash: result.length <= 1 || !result.endsWith("/")
 * @ensures notEmpty: implies(value.length >= 1, result.length >= 1)
 */
export function stripTrailingSlashes(value) {
  let end = value.length;
  /**
   * @invariant 0 <= end && end <= value.length && Number.isInteger(end) && (end >= 1 || value.length === 0)
   * @decreases end
   */
  while (end > 1 && value.charCodeAt(end - 1) === 47) end -= 1;
  return end === value.length ? value : value.slice(0, end);
}
