import { ChangeDetectionStrategy, Component, computed, input, signal } from '@angular/core';

import { NamedSeries } from '../dashboard.metrics';

/**
 * Rounded-top bar chart for trip volume per period.
 *
 * <p>Bars are HTML rather than SVG: heights are simple percentages, and CSS gives us the rounded
 * caps, the peak highlight, and the hover transition for free — no path maths, no viewBox scaling
 * to reason about at small widths.
 *
 * <p>The tallest bar is highlighted in the accent colour, following the reference design, so the
 * peak reads without hunting along the axis.
 */
@Component({
  selector: 'trms-bar-chart',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="chart" (pointerleave)="hover.set(null)">
      @for (bar of bars(); track bar.label; let i = $index) {
        <div
          class="col"
          [class.is-peak]="bar.isPeak"
          [class.is-hover]="hover() === i"
          (pointerenter)="hover.set(i)"
        >
          <div class="track">
            @if (hover() === i) {
              <span class="tip">{{ bar.value }}</span>
            }
            <div
              class="bar"
              [style.height.%]="bar.height"
              [style.animation-delay]="i * 55 + 'ms'"
            ></div>
          </div>
          <span class="label">{{ bar.label }}</span>
        </div>
      }
    </div>
  `,
  styles: `
    :host { display: block; }

    .chart {
      display: flex;
      align-items: flex-end;
      gap: clamp(0.3rem, 1.4vw, 0.85rem);
      height: clamp(190px, 24vw, 240px);
    }

    .col {
      flex: 1;
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 0.55rem;
      height: 100%;
      min-width: 0;
    }

    .track {
      position: relative;
      flex: 1;
      width: 100%;
      display: flex;
      align-items: flex-end;
      justify-content: center;
    }

    .bar {
      width: 100%;
      max-width: 2.6rem;
      border-radius: 10px;
      background: #dbe2f5;
      transform-origin: bottom;
      animation: grow 0.75s cubic-bezier(0.22, 1, 0.36, 1) both;
      transition: background 0.2s ease, transform 0.2s ease;
    }

    /* Hatched fill de-emphasises the non-peak bars, as in the reference. */
    .bar {
      background-image: repeating-linear-gradient(
        -45deg,
        rgba(255, 255, 255, 0.55) 0 3px,
        transparent 3px 7px
      );
    }

    .col.is-peak .bar {
      background-color: #f97316;
      background-image: none;
    }

    .col.is-hover .bar {
      background-color: #3538f5;
      background-image: none;
      transform: scaleY(1.02);
    }

    .col.is-peak.is-hover .bar { background-color: #ea6a0c; }

    .label {
      font-size: 0.72rem;
      color: #94a3b8;
      font-variant-numeric: tabular-nums;
      white-space: nowrap;
    }

    .tip {
      position: absolute;
      bottom: calc(100% + 0.4rem);
      left: 50%;
      transform: translateX(-50%);
      padding: 0.2rem 0.5rem;
      border-radius: 999px;
      background: #0f172a;
      color: #fff;
      font-size: 0.7rem;
      font-weight: 650;
      font-variant-numeric: tabular-nums;
      white-space: nowrap;
      pointer-events: none;
      z-index: 2;
    }

    @keyframes grow {
      from { transform: scaleY(0); opacity: 0.4; }
      to   { transform: scaleY(1); opacity: 1; }
    }

    @media (prefers-reduced-motion: reduce) {
      .bar { animation: none; transition: none; }
      .col.is-hover .bar { transform: none; }
    }
  `,
})
export class BarChart {
  readonly series = input.required<NamedSeries>();

  protected readonly hover = signal<number | null>(null);

  protected readonly bars = computed(() => {
    const points = this.series().points;
    // Guard the divide for an empty or all-zero series.
    const max = Math.max(1, ...points.map((p) => p.value));

    return points.map((p) => ({
      label: p.label,
      value: p.value,
      height: (p.value / max) * 100,
      isPeak: p.value === max && max > 0,
    }));
  });
}
