/**
 * Contracts for the Truck-Driver Mapping screens, transcribed from the legacy
 * `com.trms.tenant.master.truckdrivermapping` package rather than invented — every field here is a
 * column of `truck_driver_mapping`, or a projection of the legacy `list`/`edit` queries.
 */

/** Truck dropdown entry. `text` is the licence plate, which is what legacy selected. */
export interface TruckOption {
  readonly id: number;
  readonly text: string;
}

/**
 * Driver dropdown entry — id is the employee code, so this cannot share {@link TruckOption}.
 *
 * <p>Both the primary and secondary selects are filled from the same list, as in legacy. It is
 * every employee whose designation name contains "DRIVER": two designations in this database,
 * "Driver" and "HEAVY COMMERCIAL DRIVER", covering 215 people.
 */
export interface DriverOption {
  readonly id: string;
  readonly text: string;
}

/** One row of the list screen — the projection of legacy `list`. */
export interface TruckDriverListRow {
  readonly truckDriverMappingId: number;
  readonly truckId: number;
  readonly driverId: string;
  readonly secDriverId: string | null;
  /**
   * The VIN. The legacy list headed this column "Truck Reg No" and the plate column
   * "Truck Plate No (VIN)", which is the wrong way round against the actual data — reg no holds
   * values like "9BSP6X400F3879884" and the plate holds "KCJ 168A".
   */
  readonly truckRegNo: string;
  readonly licensePlate: string;
  readonly driverName: string;
  /** Null when no secondary driver is assigned — 266 of 269 rows. */
  readonly secDriverName: string | null;
  /** ISO date strings on the wire. */
  readonly fromDate: string;
  readonly toDate: string;
}

/** The full mapping record, as the legacy `edit` query returned it. */
export interface TruckDriverDetail {
  readonly truckDriverMappingId: number | null;
  readonly truckId: number | null;
  readonly driverId: string;
  readonly secDriverId: string | null;
  readonly fromDate: string;
  readonly toDate: string;
  /** Display only — never read on save. */
  readonly truckRegNo: string | null;
  readonly licensePlate: string | null;
  readonly driverName: string | null;
  readonly secDriverName: string | null;
}

export function emptyTruckDriver(): TruckDriverDetail {
  return {
    truckDriverMappingId: null,
    truckId: null,
    driverId: '',
    secDriverId: null,
    fromDate: '',
    toDate: '',
    truckRegNo: null,
    licensePlate: null,
    driverName: null,
    secDriverName: null,
  };
}
