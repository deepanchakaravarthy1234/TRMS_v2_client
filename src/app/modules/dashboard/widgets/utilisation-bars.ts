import { ChangeDetectionStrategy, Component, input } from '@angular/core';

import { UtilisationBar } from '../dashboard.metrics';

/**
 * Comparative horizontal bars for driver / vehicle utilisation.
 *
 * <p>A ranked horizontal list rather than a vertical bar chart: the labels are registration plates
 * and names, which are unreadable rotated under a vertical axis, and the ordering is the point —
 * who is over- and under-used.
 */
@Component({
  selector: 'trms-utilisation-bars',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ul class="list">
      @for (row of rows(); track row.label; let i = $index) {
        <li class="row">
          <div class="row__head">
            <span class="row__label">{{ row.label }}</span>
            <span class="row__sub">{{ row.sublabel }}</span>
            <span class="row__pct">{{ row.percent }}%</span>
          </div>

          <div class="track">
            <div
              class="fill"
              [style.width.%]="row.percent"
              [style.background]="row.color"
              [style.animation-delay]="i * 80 + 'ms'"
            ></div>
          </div>
        </li>
      }
    </ul>
  `,
  styles: `
    :host { display: block; }

    .list {
      list-style: none;
      margin: 0;
      padding: 0;
      display: flex;
      flex-direction: column;
      gap: 0.95rem;
    }

    .row__head {
      display: flex;
      align-items: baseline;
      gap: 0.5rem;
      margin-bottom: 0.4rem;
    }

    .row__label {
      font-size: 0.82rem;
      font-weight: 650;
      color: #0f172a;
      white-space: nowrap;
    }

    .row__sub {
      font-size: 0.74rem;
      color: #94a3b8;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    .row__pct {
      margin-left: auto;
      font-size: 0.8rem;
      font-weight: 650;
      color: #475569;
      font-variant-numeric: tabular-nums;
    }

    .track {
      height: 0.5rem;
      border-radius: 999px;
      background: rgba(15, 23, 42, 0.07);
      overflow: hidden;
    }

    .fill {
      height: 100%;
      border-radius: 999px;
      transform-origin: left;
      animation: extend 0.8s cubic-bezier(0.22, 1, 0.36, 1) both;
    }

    @keyframes extend {
      from { transform: scaleX(0); }
      to   { transform: scaleX(1); }
    }

    @media (prefers-reduced-motion: reduce) {
      .fill { animation: none; }
    }
  `,
})
export class UtilisationBars {
  readonly rows = input.required<readonly UtilisationBar[]>();
}
