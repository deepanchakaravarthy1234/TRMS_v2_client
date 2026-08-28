import { ChangeDetectionStrategy, Component, computed, input, signal } from '@angular/core';

import { DonutSlice } from '../dashboard.metrics';

const SIZE = 200;
const RADIUS = 78;
const STROKE = 26;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

/**
 * Donut chart for a categorical breakdown — vehicle status, maintenance state.
 *
 * <p>Drawn as a single circle per slice using `stroke-dasharray` and `stroke-dashoffset` rather
 * than arc paths: no trigonometry, and each slice animates in cleanly by transitioning its own
 * dash offset from a full circle.
 *
 * <p>Hovering a slice or a legend row lifts that slice and swaps the centre readout to it, so the
 * legend and the ring are one interaction rather than two.
 */
@Component({
  selector: 'trms-donut-chart',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="donut">
      <div class="ring">
        <svg [attr.viewBox]="'0 0 ' + size + ' ' + size" role="img" [attr.aria-label]="ariaLabel()">
          <g [attr.transform]="'rotate(-90 ' + size / 2 + ' ' + size / 2 + ')'">
            @for (arc of arcs(); track arc.label; let i = $index) {
              <circle
                class="arc"
                [class.is-dim]="hover() !== null && hover() !== i"
                [attr.cx]="size / 2"
                [attr.cy]="size / 2"
                [attr.r]="radius"
                [attr.stroke]="arc.color"
                [attr.stroke-dasharray]="arc.dash"
                [attr.stroke-dashoffset]="arc.offset"
                [style.animation-delay]="i * 90 + 'ms'"
                (pointerenter)="hover.set(i)"
                (pointerleave)="hover.set(null)"
              />
            }
          </g>
        </svg>

        <div class="centre">
          <p class="centre__value">{{ centreValue() }}</p>
          <p class="centre__label">{{ centreLabel() }}</p>
        </div>
      </div>

      <ul class="legend">
        @for (arc of arcs(); track arc.label; let i = $index) {
          <li
            class="legend__row"
            [class.is-active]="hover() === i"
            (pointerenter)="hover.set(i)"
            (pointerleave)="hover.set(null)"
          >
            <span class="legend__swatch" [style.background]="arc.color"></span>
            <span class="legend__label">{{ arc.label }}</span>
            <span class="legend__value">{{ arc.value }}</span>
            <span class="legend__pct">{{ arc.percent }}%</span>
          </li>
        }
      </ul>
    </div>
  `,
  styles: `
    :host { display: block; }

    .donut {
      display: flex;
      align-items: center;
      gap: clamp(1rem, 3vw, 2rem);
      flex-wrap: wrap;
    }

    .ring { position: relative; flex: 0 0 auto; width: clamp(150px, 40%, 190px); }

    svg { width: 100%; height: auto; display: block; }

    .arc {
      /* One full circumference at r=78 (2πr is about 490). The sweep keyframe starts each
         slice offset by a whole turn so it appears to draw itself around the ring; the end
         state is the element's own bound stroke-dashoffset. */
      --full: 490;

      fill: none;
      stroke-width: 26;
      stroke-linecap: butt;
      cursor: pointer;
      transform-origin: center;
      animation: sweep 0.85s cubic-bezier(0.22, 1, 0.36, 1) both;
      transition: opacity 0.2s ease, stroke-width 0.2s ease;
    }

    .arc:hover { stroke-width: 30; }
    .arc.is-dim { opacity: 0.32; }

    .centre {
      position: absolute;
      inset: 0;
      display: grid;
      place-content: center;
      text-align: center;
      pointer-events: none;
    }

    .centre__value {
      margin: 0;
      font-size: 1.7rem;
      font-weight: 700;
      letter-spacing: -0.03em;
      color: #0f172a;
      font-variant-numeric: tabular-nums;
    }

    .centre__label {
      margin: 0.1rem 0 0;
      font-size: 0.7rem;
      color: #64748b;
      max-width: 6.5rem;
      line-height: 1.25;
    }

    .legend {
      flex: 1 1 11rem;
      min-width: 0;
      list-style: none;
      margin: 0;
      padding: 0;
      display: flex;
      flex-direction: column;
      gap: 0.15rem;
    }

    .legend__row {
      display: flex;
      align-items: center;
      gap: 0.5rem;
      padding: 0.35rem 0.45rem;
      border-radius: 8px;
      font-size: 0.78rem;
      cursor: pointer;
      transition: background 0.16s ease;
    }

    .legend__row.is-active { background: rgba(15, 23, 42, 0.05); }

    .legend__swatch { width: 0.6rem; height: 0.6rem; border-radius: 3px; flex-shrink: 0; }

    .legend__label {
      color: #475569;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    .legend__value {
      margin-left: auto;
      font-weight: 650;
      color: #0f172a;
      font-variant-numeric: tabular-nums;
    }

    .legend__pct {
      width: 2.6rem;
      text-align: right;
      color: #94a3b8;
      font-variant-numeric: tabular-nums;
    }

    @keyframes sweep {
      from { stroke-dashoffset: var(--full); opacity: 0; }
    }

    @media (prefers-reduced-motion: reduce) {
      .arc { animation: none; transition: none; }
      .arc:hover { stroke-width: 26; }
    }
  `,
})
export class DonutChart {
  readonly slices = input.required<readonly DonutSlice[]>();
  /** Label under the centre total when no slice is hovered. */
  readonly centreCaption = input('total');

  protected readonly size = SIZE;
  protected readonly radius = RADIUS;

  protected readonly hover = signal<number | null>(null);

  protected readonly total = computed(() =>
    this.slices().reduce((sum, s) => sum + s.value, 0),
  );

  protected readonly arcs = computed(() => {
    const total = this.total();
    let consumed = 0;

    return this.slices().map((slice) => {
      // An all-zero set would divide by zero; render every slice as empty instead.
      const fraction = total === 0 ? 0 : slice.value / total;
      const length = fraction * CIRCUMFERENCE;

      const arc = {
        label: slice.label,
        color: slice.color,
        value: slice.value,
        percent: Math.round(fraction * 100),
        dash: `${length} ${CIRCUMFERENCE - length}`,
        // Offset walks each slice around the ring by however much precedes it.
        offset: -consumed,
      };

      consumed += length;
      return arc;
    });
  });

  protected readonly centreValue = computed(() => {
    const index = this.hover();
    return index === null ? this.total() : this.slices()[index]?.value ?? 0;
  });

  protected readonly centreLabel = computed(() => {
    const index = this.hover();
    return index === null ? this.centreCaption() : this.slices()[index]?.label ?? '';
  });

  protected readonly ariaLabel = computed(() =>
    this.slices().map((s) => `${s.label}: ${s.value}`).join(', '),
  );
}
