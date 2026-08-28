/**
 * Contracts for the analytics half of the dashboard — KPIs and chart series.
 *
 * <p>Separate from `dashboard.models.ts`, which holds the legacy operational panel rows. These are
 * new: the legacy dashboard had no KPI tiles and only one chart.
 */

/** A single headline metric tile. */
export interface KpiMetric {
  readonly id: string;
  readonly label: string;
  readonly value: number;
  /** Rendered after the value, e.g. "%" or " km". */
  readonly suffix?: string;
  /** Percent change against the previous period. Negative renders as a decline. */
  readonly change: number;
  /** Whether a rise is good. Maintenance Due rising is bad; Active Trips rising is good. */
  readonly riseIsGood: boolean;
  readonly icon: KpiIcon;
  readonly tone: 'primary' | 'accent' | 'positive' | 'warning' | 'danger' | 'neutral';
  /** Optional sparkline — omitted where a trend would be noise rather than signal. */
  readonly trend?: readonly number[];
}

export type KpiIcon =
  | 'truck'
  | 'truck-active'
  | 'truck-idle'
  | 'driver'
  | 'route'
  | 'check'
  | 'clock'
  | 'wrench';

/** One point of a time series. `label` is the axis tick. */
export interface SeriesPoint {
  readonly label: string;
  readonly value: number;
}

/** A named series, used by the multi-series area and bar charts. */
export interface NamedSeries {
  readonly name: string;
  readonly color: string;
  readonly points: readonly SeriesPoint[];
}

/** One slice of the vehicle-status donut. */
export interface DonutSlice {
  readonly label: string;
  readonly value: number;
  readonly color: string;
}

/** A single utilisation row — driver or vehicle — as a comparative bar. */
export interface UtilisationBar {
  readonly label: string;
  readonly sublabel: string;
  /** 0–100. */
  readonly percent: number;
  readonly color: string;
}

/** One entry in the activity / alerts feed. */
export interface ActivityItem {
  readonly id: string;
  readonly title: string;
  readonly detail: string;
  readonly time: string;
  readonly severity: 'info' | 'success' | 'warning' | 'critical';
}

/** Everything the analytics half of the dashboard renders. */
export interface DashboardMetrics {
  readonly kpis: readonly KpiMetric[];
  readonly fleetActivity: readonly NamedSeries[];
  readonly tripStatistics: NamedSeries;
  readonly vehicleStatus: readonly DonutSlice[];
  readonly utilisation: readonly UtilisationBar[];
  readonly maintenance: readonly DonutSlice[];
  readonly activity: readonly ActivityItem[];
}
