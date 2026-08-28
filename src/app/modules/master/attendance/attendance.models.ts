/**
 * Contracts for the Attendance Report screen, transcribed from the real
 * `com.Trms.master.attendance` backend package rather than invented.
 *
 * <p>Legacy's own on-screen grid was dead code (the DAO stub it called returned null); this is a
 * genuinely new, working implementation of what the legacy UI's year/month filters and grid
 * placeholder always intended.
 */

/** {code, name} pair for the company dropdown — same shape as Employee Master's Option. */
export interface CompanyOption {
  readonly code: string;
  readonly name: string;
}

/** One employee's status for one calendar day. `status` is 'P' | 'LV' | 'TRIP' | 'NONE'. */
export interface DayStatus {
  readonly date: string;
  readonly status: 'P' | 'LV' | 'TRIP' | 'NONE';
}

/** One employee's row in the report grid. */
export interface AttendanceRow {
  readonly empId: string;
  readonly empName: string;
  readonly designationName: string;
  readonly days: readonly DayStatus[];
}

export const MONTHS: ReadonlyArray<{ value: number; label: string }> = [
  { value: 1, label: 'January' },
  { value: 2, label: 'February' },
  { value: 3, label: 'March' },
  { value: 4, label: 'April' },
  { value: 5, label: 'May' },
  { value: 6, label: 'June' },
  { value: 7, label: 'July' },
  { value: 8, label: 'August' },
  { value: 9, label: 'September' },
  { value: 10, label: 'October' },
  { value: 11, label: 'November' },
  { value: 12, label: 'December' },
];

/** Current year and the four before it — legacy computed the identical range with a five-way SQL
 * UNION of EXTRACT(YEAR FROM NOW() - INTERVAL 'n YEAR'); this is the same range without a
 * round trip for pure arithmetic. */
export function recentYears(): readonly number[] {
  const current = new Date().getFullYear();
  return [current, current - 1, current - 2, current - 3, current - 4];
}
