import { ChangeDetectionStrategy, Component, computed, effect, inject, input } from '@angular/core';

import { CountUp } from '../../../shared/animation/count-up';
import { KpiMetric } from '../dashboard.metrics';

/**
 * One headline metric tile: large value, label, change indicator, icon, and an optional sparkline.
 *
 * <p>The change chip is coloured by whether the movement is *good*, not by its sign — `riseIsGood`
 * on the metric decides. Maintenance Due climbing 20% is red; Inactive Trucks falling 8% is green.
 * Colouring purely by sign would tell an operations manager the wrong story at a glance.
 */
@Component({
  selector: 'trms-kpi-card',
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [CountUp],
  template: `
    <article class="kpi" [attr.data-tone]="metric().tone">
      <header class="kpi__head">
        <span class="kpi__icon" [innerHTML]="iconPath()"></span>

        <span class="kpi__change" [class.is-good]="isGood()" [class.is-bad]="!isGood()">
          <svg viewBox="0 0 12 12" width="10" height="10" aria-hidden="true"
               [style.transform]="metric().change < 0 ? 'rotate(180deg)' : null">
            <path d="M6 2.5 10 8H2z" fill="currentColor"/>
          </svg>
          {{ absChange() }}%
        </span>
      </header>

      <p class="kpi__value">
        {{ counted() }}<span class="kpi__suffix">{{ metric().suffix }}</span>
      </p>

      <p class="kpi__label">{{ metric().label }}</p>

      @if (sparkline(); as spark) {
        <svg class="kpi__spark" [attr.viewBox]="'0 0 ' + spark.width + ' ' + spark.height"
             preserveAspectRatio="none" aria-hidden="true">
          <path class="kpi__sparkfill" [attr.d]="spark.area" />
          <path class="kpi__sparkline" [attr.d]="spark.line" />
        </svg>
      }
    </article>
  `,
  styles: `
    :host { display: block; }

    .kpi {
      position: relative;
      display: flex;
      flex-direction: column;
      gap: 0.35rem;
      height: 100%;
      padding: 1.15rem 1.15rem 1rem;
      border-radius: 18px;
      background: rgba(255, 255, 255, 0.72);
      border: 1px solid rgba(255, 255, 255, 0.9);
      backdrop-filter: blur(20px) saturate(150%);
      -webkit-backdrop-filter: blur(20px) saturate(150%);
      box-shadow:
        0 1px 2px rgba(15, 23, 42, 0.04),
        0 10px 24px -12px rgba(15, 23, 42, 0.18);
      overflow: hidden;
      transition: transform 0.24s cubic-bezier(0.22, 1, 0.36, 1),
                  box-shadow 0.24s cubic-bezier(0.22, 1, 0.36, 1);
    }

    .kpi:hover {
      transform: translateY(-3px);
      box-shadow:
        0 1px 2px rgba(15, 23, 42, 0.05),
        0 18px 34px -14px rgba(15, 23, 42, 0.26);
    }

    .kpi__head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 0.75rem;
    }

    .kpi__icon {
      display: grid;
      place-items: center;
      width: 2.1rem;
      height: 2.1rem;
      border-radius: 10px;
      color: var(--tone);
      background: color-mix(in srgb, var(--tone) 12%, transparent);
    }

    .kpi__change {
      display: inline-flex;
      align-items: center;
      gap: 0.2rem;
      padding: 0.2rem 0.45rem;
      border-radius: 999px;
      font-size: 0.7rem;
      font-weight: 650;
      font-variant-numeric: tabular-nums;
    }

    .kpi__change.is-good { color: #047857; background: rgba(16, 185, 129, 0.14); }
    .kpi__change.is-bad  { color: #b91c1c; background: rgba(239, 68, 68, 0.13); }

    .kpi__value {
      margin: 0.2rem 0 0;
      font-size: 1.95rem;
      font-weight: 700;
      letter-spacing: -0.035em;
      line-height: 1.05;
      color: #0f172a;
      /* Fixed-width digits: without this the value visibly jitters while counting up. */
      font-variant-numeric: tabular-nums;
    }

    .kpi__suffix { font-size: 1rem; font-weight: 600; color: #64748b; margin-left: 0.1rem; }

    .kpi__label {
      margin: 0;
      font-size: 0.78rem;
      font-weight: 500;
      color: #64748b;
    }

    .kpi__spark {
      width: 100%;
      height: 2.1rem;
      margin-top: 0.55rem;
      overflow: visible;
    }

    .kpi__sparkline {
      fill: none;
      stroke: var(--tone);
      stroke-width: 2;
      stroke-linecap: round;
      stroke-linejoin: round;
      vector-effect: non-scaling-stroke;
    }

    .kpi__sparkfill { fill: color-mix(in srgb, var(--tone) 14%, transparent); stroke: none; }

    /* Tone drives icon, sparkline and tint from one variable per card. */
    .kpi[data-tone='primary']  { --tone: #3538f5; }
    .kpi[data-tone='accent']   { --tone: #f97316; }
    .kpi[data-tone='positive'] { --tone: #10b981; }
    .kpi[data-tone='warning']  { --tone: #f59e0b; }
    .kpi[data-tone='danger']   { --tone: #ef4444; }
    .kpi[data-tone='neutral']  { --tone: #64748b; }

    @media (prefers-reduced-motion: reduce) {
      .kpi { transition: none; }
      .kpi:hover { transform: none; }
    }
  `,
})
export class KpiCard {
  readonly metric = input.required<KpiMetric>();
  /** Stagger offset in ms, so a row of tiles counts up in sequence rather than in lockstep. */
  readonly delay = input(0);

  private readonly countUp = inject(CountUp);

  protected readonly counted = this.countUp.value;

  protected readonly absChange = computed(() => Math.abs(this.metric().change).toFixed(1));

  /** Good = moving in the direction this metric wants, per `riseIsGood`. */
  protected readonly isGood = computed(() => {
    const { change, riseIsGood } = this.metric();
    return change >= 0 ? riseIsGood : !riseIsGood;
  });

  protected readonly sparkline = computed(() => {
    const trend = this.metric().trend;
    if (!trend || trend.length < 2) {
      return null;
    }

    const width = 100;
    const height = 32;
    const min = Math.min(...trend);
    const max = Math.max(...trend);
    // A flat series has zero range; fall back to 1 so every point lands mid-height
    // instead of dividing by zero.
    const range = max - min || 1;

    const points = trend.map((value, index) => ({
      x: (index / (trend.length - 1)) * width,
      y: height - ((value - min) / range) * (height - 4) - 2,
    }));

    const line = points
      .map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x.toFixed(2)},${p.y.toFixed(2)}`)
      .join(' ');

    return {
      width,
      height,
      line,
      area: `${line} L${width},${height} L0,${height} Z`,
    };
  });

  protected readonly iconPath = computed(() => ICONS[this.metric().icon]);

  constructor() {
    effect(() => this.countUp.start(this.metric().value, 900, this.delay()));
  }
}

/**
 * Inline SVG markup per icon.
 *
 * <p>Bound with `innerHTML`. These are constants in this file — never user input — so there is no
 * injection surface; Angular's sanitiser keeps the SVG intact either way.
 */
const ICONS: Record<KpiMetric['icon'], string> = {
  'truck': svg('<path d="M3 7h11v9H3z"/><path d="M14 10h4l3 3v3h-7z"/><circle cx="7" cy="18" r="1.8"/><circle cx="17" cy="18" r="1.8"/>'),
  'truck-active': svg('<path d="M3 7h11v9H3z"/><path d="M14 10h4l3 3v3h-7z"/><circle cx="7" cy="18" r="1.8"/><circle cx="17" cy="18" r="1.8"/><path d="M1 10h4"/><path d="M1 13h3"/>'),
  'truck-idle': svg('<path d="M3 7h11v9H3z"/><path d="M14 10h4l3 3v3h-7z"/><circle cx="7" cy="18" r="1.8"/><circle cx="17" cy="18" r="1.8"/><path d="M9 10v4"/><path d="M12 10v4"/>'),
  'driver': svg('<circle cx="12" cy="8" r="3.4"/><path d="M4.5 20c1.4-3.6 4.2-5.5 7.5-5.5s6.1 1.9 7.5 5.5"/>'),
  'route': svg('<circle cx="6" cy="18" r="2.4"/><circle cx="18" cy="6" r="2.4"/><path d="M8.4 18h6.1a3.5 3.5 0 0 0 0-7H9.5a3.5 3.5 0 0 1 0-7H15"/>'),
  'check': svg('<circle cx="12" cy="12" r="9"/><path d="M8 12.4l2.7 2.7L16 9.8"/>'),
  'clock': svg('<circle cx="12" cy="12" r="9"/><path d="M12 7v5.3l3.4 2"/>'),
  'wrench': svg('<path d="M14.7 6.3a4 4 0 0 0 5.1 5.1l-8 8a2.6 2.6 0 0 1-3.7-3.7z"/><path d="M6 18h.01"/>'),
};

function svg(inner: string): string {
  return (
    '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" ' +
    'stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">' + inner + '</svg>'
  );
}
