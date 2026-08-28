/**
 * Contracts for the Truck Master screens, transcribed from the legacy
 * `com.trms.tenant.master.truck` package (`TruckBean` / `TruckQueryutil`) rather than invented —
 * every field here exists in `truck_master` / `truck_contract` and appears in the legacy
 * INSERT / edit statements.
 */

/** One row of the list screen — the exact columns of `TruckQueryutil.list`. */
export interface TruckListRow {
  readonly truckId: number;
  readonly model: string;
  readonly licensePlate: string;
  readonly truckRegNo: string;
  readonly modelYear: string;
  readonly isActive: boolean;
  /** Derived server-side in legacy: `case when is_active then 'ACTIVE' else 'INACTIVE'`. */
  readonly status: 'ACTIVE' | 'INACTIVE';
}

/**
 * The full truck record, as the legacy `edit` query returned it.
 *
 * <p>Numeric-looking values (`seatsNo`, `doors`, `lastOdometer`, `catalogValue`…) are strings
 * because the legacy columns store them as text. Kept as strings at the wire level so the new
 * backend can migrate column types without breaking this contract; the form still validates them
 * as numbers before submit.
 */
export interface TruckDetail {
  readonly truckId: number | null;

  // identity
  readonly licensePlate: string;
  readonly truckRegNo: string;
  readonly model: string;
  readonly modelYear: string;
  readonly chassisNo: string;
  readonly tag: string;
  readonly company: string;

  // specification
  readonly seatsNo: string;
  readonly doors: string;
  readonly color: string;
  readonly transmission: string;
  readonly fuelType: number | null;
  readonly emissions: string;
  readonly horsepower: string;
  readonly horsepowerTaxation: string;
  readonly power: string;
  readonly truckAvgSpeed: number | null;
  readonly lastOdometer: string;

  // value
  readonly catalogValue: string;
  readonly residualValue: string;

  /**
   * Resolved server-side from truck_driver_mapping for today — not the denormalised
   * truck_master.current_driver column, which legacy left stale.
   */
  readonly currentDriverEmpId: string | null;

  /**
   * Enriched by master-service via Feign to hrms-service. Null when hrms is unreachable —
   * the read degrades rather than failing, since the name is decoration.
   */
  readonly currentDriverName: string | null;

  readonly isActive: boolean;

  readonly contract: TruckContract | null;
}

/** The `truck_contract` section, per `TruckQueryutil.edit_con` / `INSERT_con`. */
export interface TruckContract {
  readonly type: string;
  readonly odometerAtCreation: string;
  /** dd/mm/yyyy in legacy; ISO here, formatted at the edge. */
  readonly invoiceDate: string;
  readonly handoverDate: string;
  readonly contractor: string;
  readonly contractRef: string;
  readonly vendor: string;
}

/** `{id, text}` pairs — the shape every legacy selectivity endpoint returned. */
export interface Option {
  readonly id: string;
  readonly text: string;
}

/** Lookup lists the form needs, fetched together so the screen renders in one round trip. */
export interface TruckLookups {
  /** Legacy `DriverList`: employees whose designation is DRIVER, as "EMPID - Name". */
  readonly drivers: readonly Option[];
  /** Legacy def_table ids 220–224. */
  readonly fuelTypes: readonly Option[];
  readonly vendors: readonly Option[];
  readonly companies: readonly Option[];
}

export function emptyTruckDetail(): TruckDetail {
  return {
    truckId: null,
    licensePlate: '',
    truckRegNo: '',
    model: '',
    modelYear: '',
    chassisNo: '',
    tag: '',
    company: '',
    seatsNo: '',
    doors: '',
    color: '',
    transmission: '',
    fuelType: null,
    emissions: '',
    horsepower: '',
    horsepowerTaxation: '',
    power: '',
    truckAvgSpeed: null,
    lastOdometer: '',
    catalogValue: '',
    residualValue: '',
    currentDriverEmpId: null,
    currentDriverName: null,
    isActive: true,
    contract: null,
  };
}
