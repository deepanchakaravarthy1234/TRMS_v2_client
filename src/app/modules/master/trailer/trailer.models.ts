/**
 * Contracts for the Trailer Master screens, transcribed from the legacy
 * `com.trms.tenant.master.trailer` package rather than invented — every field here is a column
 * of `trailer`, or a projection of the legacy trip-history query.
 */

/** One row of the list screen. */
export interface TrailerListRow {
  readonly trailerId: number;
  /** Sequence-generated reference shown to users; never entered by hand. */
  readonly refNo: number | null;
  readonly trailerNo: string;
  readonly trailerType: string;
  readonly numberOfAxles: number | null;
  readonly capacity: string;
  readonly remarks: string;
}

/** The full trailer record. Same shape as the list row — `trailer` is a small table. */
export type TrailerDetail = TrailerListRow;

/**
 * One trip this trailer has run.
 *
 * <p>Read-only, and assembled server-side from operation and hrms data. `driverName` is null when
 * the trip had no driver assigned — legacy's INNER JOIN dropped those trips instead of showing them.
 */
export interface TrailerTrip {
  readonly tripNo: string;
  readonly truckNo: string | null;
  readonly fromLocation: string | null;
  readonly toLocation: string | null;
  readonly eta: string | null;
  readonly etd: string | null;
  readonly tripStartDate: string | null;
  readonly driverName: string | null;
}

export function emptyTrailer(): TrailerDetail {
  return {
    trailerId: 0,
    refNo: null,
    trailerNo: '',
    trailerType: '',
    numberOfAxles: null,
    capacity: '',
    remarks: '',
  };
}
