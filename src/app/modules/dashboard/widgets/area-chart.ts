import { ChangeDetectionStrategy, Component, computed, input, signal } from '@angular/core';

import { NamedSeries } from '../dashboard.metrics';

const VIEW_W = 720;
const VIEW_H = 260;
const PAD = { top: 16, right: 12, bottom: 28, left: 34 };

/**
 * Multi-series area chart for the fleet activity trend.
 *
 * <p>Hand-built SVG rather than a charting library: the whole chart is three paths and a handful of
 * ticks, and pulling in a library for that would add a dependency, a bundle, and a second styling
 * system to keep in sync with the glass design.
 *
 * <p>Curves are Catmull-Rom converted to cubic Béziers, which passes exactly through every data
 * point. A plain quadratic smoothing would drift off the real values, which on an operations chart
 * means drawing numbers nobody reported.
 */
@Component({
  selector: 'trms-area-chart',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="wrap">
      <svg
        [attr.viewBox]="'0 0 ' + viewW + ' ' + viewH"
        preserveAspectRatio="none"
        role="img"
        [attr.aria-label]="ariaLabel()"
        (pointermove)="onMove($event)"
        (pointerleave)="hover.set(null)"
      >
        <defs>
          @for (s of series(); track s.name; let i = $index) {
            <linearGradient [attr.id]="gradientId(i)" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" [attr.stop-color]="s.color" stop-opacity="0.28" />
              <stop offset="100%" [attr.stop-color]="s.color" stop-opacity="0" />
            </linearGradient>
          }
        </defs>

        <!-- horizontal grid + y ticks -->
        @for (tick of yTicks(); track tick.value) {
          <g>
            <line class="grid" [attr.x1]="pad.left" [attr.x2]="viewW - pad.right"
                  [attr.y1]="tick.y" [attr.y2]="tick.y" />
            <text class="ytick" [attr.x]="pad.left - 8" [attr.y]="tick.y + 3">{{ tick.value }}</text>
          </g>
        }

        <!-- one filled area + line per series -->
        @for (path of paths(); track path.name; let i = $index) {
          <g>
            <path class="area" [attr.d]="path.area" [attr.fill]="'url(#' + gradientId(i) + ')'" />
            <path
              class="line"
              [attr.d]="path.line"
              [attr.stroke]="path.color"
              [style.stroke-dasharray]="path.length"
              [style.stroke-dashoffset]="path.length"
              [style.animation-delay]="i * 160 + 'ms'"
            />
          </g>
        }

        <!-- x labels -->
        @for (tick of xTicks(); track tick.label) {
          <text class="xtick" [attr.x]="tick.x" [attr.y]="viewH - 8">{{ tick.label }}</text>
        }

        <!-- hover crosshair + points -->
        @if (hover() !== null) {
          <line class="cross" [attr.x1]="hoverX()" [attr.x2]="hoverX()"
                [attr.y1]="pad.top" [attr.y2]="viewH - pad.bottom" />
          @for (dot of hoverDots(); track dot.name) {
            <circle class="dot" [attr.cx]="dot.x" [attr.cy]="dot.y" r="4.5"
                    [attr.fill]="dot.color" />
          }
        }
      </svg>

      @if (hover() !== null) {
        <div class="tip" [style.left.%]="tipLeft()" [class.tip--flip]="tipLeft() > 62">
          <p class="tip__label">{{ hoverLabel() }}</p>
          @for (dot of hoverDots(); track dot.name) {
            <p class="tip__row">
              <span class="tip__swatch" [style.background]="dot.color"></span>
              {{ dot.name }}<strong>{{ dot.value }}</strong>
            </p>
          }
        </div>
      }
    </div>
  `,
  styles: `
    :host { display: block; }

    .wrap { position: relative; width: 100%; }

    svg { width: 100%; height: clamp(200px, 26vw, 260px); display: block; overflow: visible; }

    .grid { stroke: rgba(15, 23, 42, 0.07); stroke-width: 1; }

    .ytick, .xtick {
      fill: #94a3b8;
      font-size: 11px;
      font-variant-numeric: tabular-nums;
    }
    .ytick { text-anchor: end; }
    .xtick { text-anchor: middle; }

    .area { stroke: none; animation: fade 0.7s 0.35s ease-out both; }

    .line {
      fill: none;
      stroke-width: 2.5;
      stroke-linecap: round;
      stroke-linejoin: round;
      vector-effect: non-scaling-stroke;
      animation: draw 1.1s cubic-bezier(0.4, 0, 0.2, 1) both;
    }

    .cross { stroke: rgba(15, 23, 42, 0.22); stroke-width: 1; stroke-dasharray: 3 3; }

    .dot {
      stroke: #fff;
      stroke-width: 2;
      filter: drop-shadow(0 2px 4px rgba(15, 23, 42, 0.25));
    }

    @keyframes draw { to { stroke-dashoffset: 0; } }
    @keyframes fade { from { opacity: 0; } to { opacity: 1; } }

    .tip {
      position: absolute;
      top: 0.5rem;
      transform: translateX(-50%);
      min-width: 8.5rem;
      padding: 0.55rem 0.7rem;
      border-radius: 10px;
      background: #0f172a;
      color: #fff;
      font-size: 0.75rem;
      pointer-events: none;
      box-shadow: 0 8px 20px rgba(15, 23, 42, 0.28);
      z-index: 2;
    }

    /* Near the right edge the centred tip would overflow the card. */
    .tip--flip { transform: translateX(-92%); }

    .tip__label { margin: 0 0 0.35rem; font-weight: 600; opacity: 0.75; }

    .tip__row {
      display: flex;
      align-items: center;
      gap: 0.4rem;
      margin: 0.15rem 0 0;
      white-space: nowrap;
    }

    .tip__row strong { margin-left: auto; font-variant-numeric: tabular-nums; }

    .tip__swatch { width: 0.55rem; height: 0.55rem; border-radius: 2px; flex-shrink: 0; }

    @media (prefers-reduced-motion: reduce) {
      .line, .area { animation: none; stroke-dashoffset: 0 !important; opacity: 1; }
    }
  `,
})
export class AreaChart {
  readonly series = input.required<readonly NamedSeries[]>();

  protected readonly viewW = VIEW_W;
  protected readonly viewH = VIEW_H;
  protected readonly pad = PAD;

  protected readonly hover = signal<number | null>(null);

  /** Unique per instance, so two charts on one page cannot share a gradient id. */
  private readonly uid = Math.random().toString(36).slice(2, 8);

  protected gradientId(index: number): string {
    return `area-${this.uid}-${index}`;
  }

  private readonly pointCount = computed(() => this.series()[0]?.points.length ?? 0);

  private readonly maxValue = computed(() => {
    const values = this.series().flatMap((s) => s.points.map((p) => p.value));
    // Headroom so the peak never touches the top edge; minimum 1 guards an all-zero series.
    return Math.max(1, Math.ceil(Math.max(...values, 0) * 1.15));
  });

  private x(index: number): number {
    const count = this.pointCount();
    const span = VIEW_W - PAD.left - PAD.right;
    return PAD.left + (count <= 1 ? span / 2 : (index / (count - 1)) * span);
  }

  private y(value: number): number {
    const span = VIEW_H - PAD.top - PAD.bottom;
    return PAD.top + span - (value / this.maxValue()) * span;
  }

  protected readonly yTicks = computed(() => {
    const max = this.maxValue();
    return [0, 0.25, 0.5, 0.75, 1].map((f) => {
      const value = Math.round(max * f);
      return { value, y: this.y(value) };
    });
  });

  protected readonly xTicks = computed(() =>
    (this.series()[0]?.points ?? []).map((p, i) => ({ label: p.label, x: this.x(i) })),
  );

  protected readonly paths = computed(() =>
    this.series().map((s) => {
      const pts = s.points.map((p, i) => ({ x: this.x(i), y: this.y(p.value) }));
      const line = smoothPath(pts);
      const baseline = VIEW_H - PAD.bottom;
      return {
        name: s.name,
        color: s.color,
        line,
        area: `${line} L${pts[pts.length - 1].x},${baseline} L${pts[0].x},${baseline} Z`,
        // Rough path length for the draw animation. Exact length would need getTotalLength()
        // on a live node; an overestimate simply means the dash fully clears, which is fine.
        length: VIEW_W * 2,
      };
    }),
  );

  protected readonly hoverX = computed(() => this.x(this.hover() ?? 0));

  protected readonly hoverLabel = computed(
    () => this.series()[0]?.points[this.hover() ?? 0]?.label ?? '',
  );

  protected readonly hoverDots = computed(() => {
    const index = this.hover();
    if (index === null) {
      return [];
    }
    return this.series().map((s) => ({
      name: s.name,
      color: s.color,
      value: s.points[index]?.value ?? 0,
      x: this.x(index),
      y: this.y(s.points[index]?.value ?? 0),
    }));
  });

  protected readonly ariaLabel = computed(
    () => `Fleet activity trend: ${this.series().map((s) => s.name).join(' and ')}.`,
  );

  protected onMove(event: PointerEvent): void {
    const svg = event.currentTarget as SVGSVGElement;
    const rect = svg.getBoundingClientRect();
    // Map the pointer into viewBox space before comparing against plotted x positions —
    // the SVG is scaled to its container, so client pixels are not view units.
    const viewX = ((event.clientX - rect.left) / rect.width) * VIEW_W;

    const count = this.pointCount();
    if (count === 0) {
      return;
    }

    const span = VIEW_W - PAD.left - PAD.right;
    const ratio = (viewX - PAD.left) / span;
    this.hover.set(Math.max(0, Math.min(count - 1, Math.round(ratio * (count - 1)))));
  }

  protected tipLeft(): number {
    return (this.hoverX() / VIEW_W) * 100;
  }
}

/**
 * Catmull-Rom spline through every point, emitted as cubic Béziers.
 *
 * <p>Chosen over quadratic smoothing because it interpolates — the curve passes through each
 * plotted value rather than near it.
 */
function smoothPath(points: readonly { x: number; y: number }[]): string {
  if (points.length === 0) {
    return '';
  }
  if (points.length < 3) {
    return points.map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x},${p.y}`).join(' ');
  }

  let d = `M${points[0].x},${points[0].y}`;

  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[i - 1] ?? points[i];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = points[i + 2] ?? p2;

    const c1x = p1.x + (p2.x - p0.x) / 6;
    const c1y = p1.y + (p2.y - p0.y) / 6;
    const c2x = p2.x - (p3.x - p1.x) / 6;
    const c2y = p2.y - (p3.y - p1.y) / 6;

    d += ` C${c1x.toFixed(2)},${c1y.toFixed(2)} ${c2x.toFixed(2)},${c2y.toFixed(2)} ${p2.x.toFixed(2)},${p2.y.toFixed(2)}`;
  }

  return d;
}
