/**
 * Contracts for the Truck-Trailer Mapping screens, transcribed from the legacy
 * `com.trms.tenant.master.trucktrailermapping` package rather than invented — every field here is
 * a column of `truck_trailer_mapping`, or a projection of the legacy `list`/`edit` queries.
 */

/** {id, text} pair — the shape legacy's truck/trailer dropdown queries returned. */
export interface Option {
  readonly id: number;
  readonly text: string;
}

/** One row of the list screen — the exact projection of legacy `list`. */
export interface TruckTrailerListRow {
  readonly truckTrailerMappingId: number;
  readonly truckId: number;
  readonly trailerId: number;
  readonly truckRegNo: string;
  readonly licensePlate: string;
  readonly trailerNo: string;
  /** ISO date strings on the wire. */
  readonly fromDate: string;
  readonly toDate: string;
}

/** The full mapping record, as the legacy `edit` query returned it. */
export interface TruckTrailerDetail {
  readonly truckTrailerMappingId: number | null;
  readonly truckId: number | null;
  readonly trailerId: number | null;
  readonly fromDate: string;
  readonly toDate: string;
  /** Display only — "truck_reg_no-license_plate", legacy's edit-screen concatenation. */
  readonly truckName: string | null;
  readonly trailerName: string | null;
}

export function emptyTruckTrailer(): TruckTrailerDetail {
  return {
    truckTrailerMappingId: null,
    truckId: null,
    trailerId: null,
    fromDate: '',
    toDate: '',
    truckName: null,
    trailerName: null,
  };
}
