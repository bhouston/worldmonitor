/** Tiny generation guard for suppressing completions from superseded async work. */
export class LatestRequestGuard {
  private generation = 0;

  /**
   * @requires this.generation >= 0 && this.generation <= 1000000000
   * @ensures newest: result === old(this.generation) + 1 && this.generation === result
   */
  begin(): number {
    this.generation += 1;
    return this.generation;
  }

  /** @ensures current: result === (generation === this.generation) */
  isCurrent(generation: number): boolean {
    return generation === this.generation;
  }
}
