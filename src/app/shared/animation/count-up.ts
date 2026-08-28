import { DestroyRef, Injectable, inject, signal } from '@angular/core';

/** Ease-out cubic — fast start, gentle settle. Keeps the last digits from feeling sluggish. */
function easeOutCubic(t: number): number {
  return 1 - Math.pow(1 - t, 3);
}

/**
 * Drives a number from 0 to a target over time, for the KPI count-up.
 *
 * <p>A plain helper rather than a directive so the animated value stays a signal the template can
 * format however it likes (decimals, suffixes, `tabular-nums`) instead of the helper writing into
 * the DOM.
 *
 * <p>Honours `prefers-reduced-motion` by jumping straight to the target — the number still arrives,
 * it just does not travel.
 */
@Injectable()
export class CountUp {
  private readonly destroyRef = inject(DestroyRef);
  private frame = 0;

  readonly value = signal(0);

  constructor() {
    this.destroyRef.onDestroy(() => cancelAnimationFrame(this.frame));
  }

  /**
   * @param target      final value
   * @param durationMs  total travel time
   * @param delayMs     stagger offset, so a row of tiles does not all start on the same frame
   */
  start(target: number, durationMs = 900, delayMs = 0): void {
    cancelAnimationFrame(this.frame);

    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      this.value.set(target);
      return;
    }

    const begin = performance.now() + delayMs;

    const step = (now: number) => {
      const elapsed = now - begin;

      if (elapsed < 0) {
        this.frame = requestAnimationFrame(step);
        return;
      }

      const progress = Math.min(1, elapsed / durationMs);
      this.value.set(Math.round(target * easeOutCubic(progress)));

      if (progress < 1) {
        this.frame = requestAnimationFrame(step);
      }
    };

    this.frame = requestAnimationFrame(step);
  }
}
