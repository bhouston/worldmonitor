/**
 * Seconds to wait before the next automatic retry, after `failures` earlier ones.
 * @requires Number.isInteger(failures) && 0 <= failures && failures <= 1000
 * @ensures inRange: 15 <= result && result <= 180
 * @ensures firstWaits: implies(failures === 0, result === 15) && implies(failures === 1, result === 30)
 * @ensures longest: implies(failures >= 4, result === 180)
 */
export function retryBackoffSeconds(failures: number): number {
  return Math.min(15 * 2 ** failures, 180);
}
