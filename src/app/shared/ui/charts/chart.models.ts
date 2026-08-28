/**
 * Shared chart contracts and the validated palette every TRMS chart draws from.
 *
 * <p>The palette is not a taste choice — it was run through the data-viz validator against this
 * dashboard's actual glass surfaces (light `#f7f9fb`, dark `#18202a`) and these are the sets that
 * passed. Three findings are baked in here and should not be casually overridden:
 *
 * <ul>
 *   <li><strong>Three categorical slots, not more.</strong> No fourth hue clears the all-pairs
 *       colour-vision floor in both modes (violet collides with blue on dark, red with orange,
 *       magenta with aqua). A fourth series folds into "Other" or becomes its own chart.</li>
 *   <li><strong>The donut is ordinal, not categorical.</strong> Vehicle status is an availability
 *       ladder, so it uses one hue stepped light→dark — which sidesteps the three-slot cap and
 *       encodes the ordering honestly.</li>
 *   <li><strong>Status colours are for badges only.</strong> As a four-segment set they fail hard
 *       (worst pair ΔE 4.1), so they are never used as series colours — only on state chips that
 *       also carry a label.</li>
 * </ul>
 */

/** One point on a time axis. */
export interface TimePoint {
  readonly label: string;
  readonly value: number;
}

/** A named series of time points. */
export interface Series {
  readonly name: string;
  readonly points: readonly TimePoint[];
}

/** One slice of the ordinal donut. */
export interface DonutSlice {
  readonly label: string;
  readonly value: number;
}

/** One row of a horizontal comparison bar chart. */
export interface BarRow {
  readonly label: string;
  readonly value: number;
  /** Optional secondary caption shown under the label (e.g. "12 trips"). */
  readonly caption?: string;
}

/** What a tooltip renders, in chart-local pixel coordinates. */
export interface TooltipState {
  readonly x: number;
  readonly y: number;
  readonly title: string;
  readonly rows: readonly { label: string; value: string; color?: string }[];
}

/**
 * Categorical series colours. Index 0..2 only — see the class docs above for why there is no
 * fourth. Each entry carries both modes; the component picks via a CSS variable so the swap
 * happens in one place.
 */
export const SERIES_COLORS = [
  { light: '#2a78d6', dark: '#3987e5' },
  { light: '#eb6834', dark: '#d95926' },
  { light: '#1baf7a', dark: '#199e70' },
] as const;

/** Ordinal ramp for the status donut, light→dark within a single hue. */
export const ORDINAL_RAMP = [
  { light: '#6da7ec', dark: '#b7d3f6' },
  { light: '#3987e5', dark: '#86b6ef' },
  { light: '#256abf', dark: '#3987e5' },
  { light: '#104281', dark: '#184f95' },
] as const;

/** Reserved state colours. Always paired with a label — never carrying meaning by hue alone. */
export const STATUS_COLORS = {
  good: '#0ca30c',
  warning: '#fab219',
  serious: '#ec835a',
  critical: '#d03b3b',
} as const;

export type StatusKey = keyof typeof STATUS_COLORS;

/** Formats a number for axis ticks and tooltips without dragging in a i18n dependency. */
export function formatCompact(value: number): string {
  if (Math.abs(value) >= 1_000_000) {
    return `${(value / 1_000_000).toFixed(1).replace(/\.0$/, '')}M`;
  }
  if (Math.abs(value) >= 1_000) {
    return `${(value / 1_000).toFixed(1).replace(/\.0$/, '')}k`;
  }
  return String(Math.round(value));
}

/**
 * A "nice" axis maximum at or above `value` — 1/2/5 x a power of ten.
 *
 * <p>Keeps gridlines on round numbers instead of the raw data max, which otherwise produces ticks
 * like 137 / 274 / 411.
 */
export function niceMax(value: number): number {
  if (value <= 0) {
    return 1;
  }
  const magnitude = 10 ** Math.floor(Math.log10(value));
  const normalised = value / magnitude;
  const step = normalised <= 1 ? 1 : normalised <= 2 ? 2 : normalised <= 5 ? 5 : 10;
  return step * magnitude;
}
