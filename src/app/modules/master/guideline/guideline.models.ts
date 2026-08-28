/**
 * Contracts for the Guideline Values screens, transcribed from
 * `com.Trms.master.guideline` (`GuidelineBean` / `GuidelineQueryUtil`) rather than invented.
 *
 * <p>Despite living on the Master menu, the backing tables are not in master_schema — see
 * `GuidelineQueryUtil`'s class doc. That is a backend/schema detail; nothing here depends on it.
 */

/** One row of the list screen — the header fields only, matching `GuidelineQueryUtil.LIST`. */
export interface GuidelineListRow {
  readonly guidelineValuesId: number;
  readonly fromLocation: number | null;
  readonly toLocation: number | null;
  readonly fromLocationName: string | null;
  readonly toLocationName: string | null;
  readonly breakevenRate: number | null;
  readonly breakevenMielage: number | null;
  readonly breakevenNoOfDays: number | null;
}

/** Fuel Consumption tab — `sales_schema.guideline_values_fuel`, one row per header. */
export interface FuelDetail {
  readonly guidelineValuesFuelId: number | null;
  readonly unit: number | null;
}

/** Road User tab — `sales_schema.guideline_values_road_user`, one row per header. */
export interface RoadUserDetail {
  readonly guidelineValuesRoadUserId: number | null;
  readonly roadUserCost: number | null;
}

/** One selected driver's row for the Mileage tab — `sales_schema.guideline_values_miledge`. */
export interface MileageRow {
  readonly guidelineValuesMiledgeId: number | null;
  readonly driverId: string;
  readonly driverName: string | null;
  readonly cost: number | null;
}

/**
 * One weight-band row of the MRG tab — `procurement_schema.mrg_weight` joined to its rate matrix
 * in `mrg_weight_charges`. `custType` is the static `CAT_A`/`CAT_B_NVOCC`/`CAT_C` choice, matching
 * legacy's client-side-only list (see {@link CUSTOMER_CATEGORIES}) — not a lookup query.
 */
export interface MrgWeightBand {
  readonly mrgWeightId: number | null;
  readonly custType: string;
  /** ISO date. */
  readonly fromDate: string;
  /** ISO date. */
  readonly toDate: string;
  readonly fromWeight: string;
  readonly toWeight: string;
  readonly m20FloorRate: number | null;
  readonly m20CeilRate: number | null;
  readonly m40FloorRate: number | null;
  readonly m40CeilRate: number | null;
  readonly m45FloorRate: number | null;
  readonly m45CeilRate: number | null;
  readonly d20FloorRate: number | null;
  readonly d20CeilRate: number | null;
  readonly d40FloorRate: number | null;
  readonly d40CeilRate: number | null;
  readonly d45FloorRate: number | null;
  readonly d45CeilRate: number | null;
}

/** Full record, as the backend's single-record fetch returns it — header plus every tab. */
export interface GuidelineDetail extends GuidelineListRow {
  readonly fuel: FuelDetail | null;
  readonly roadUser: RoadUserDetail | null;
  readonly mileage: readonly MileageRow[];
  readonly mrgBands: readonly MrgWeightBand[];
}

/** `{id, text}` pairs — the shape every legacy selectivity endpoint returned. */
export interface Option {
  readonly id: string;
  readonly text: string;
}

/**
 * Legacy's hardcoded client-side list (`$scope.customerCategoryList`), not a lookup query.
 * Reproduced verbatim, including the odd trailing space legacy has on "CAT B ".
 */
export const CUSTOMER_CATEGORIES: readonly Option[] = [
  { id: 'CAT_A', text: 'CAT A' },
  { id: 'CAT_B_NVOCC', text: 'CAT B' },
  { id: 'CAT_C', text: 'CAT C' },
];

export function emptyGuidelineDetail(): GuidelineDetail {
  return {
    guidelineValuesId: 0,
    fromLocation: null,
    toLocation: null,
    fromLocationName: null,
    toLocationName: null,
    breakevenRate: null,
    breakevenMielage: null,
    breakevenNoOfDays: null,
    fuel: null,
    roadUser: null,
    mileage: [],
    mrgBands: [],
  };
}

export function emptyMrgBand(): MrgWeightBand {
  return {
    mrgWeightId: null,
    custType: CUSTOMER_CATEGORIES[0].id,
    fromDate: '',
    toDate: '',
    fromWeight: '',
    toWeight: '',
    m20FloorRate: null,
    m20CeilRate: null,
    m40FloorRate: null,
    m40CeilRate: null,
    m45FloorRate: null,
    m45CeilRate: null,
    d20FloorRate: null,
    d20CeilRate: null,
    d40FloorRate: null,
    d40CeilRate: null,
    d45FloorRate: null,
    d45CeilRate: null,
  };
}
