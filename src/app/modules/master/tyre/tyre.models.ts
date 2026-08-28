/**
 * Contracts for the Tyre Master screens, transcribed from `com.Trms.master.tyre`
 * (`TyreBean` / `TyreQueryUtil`) rather than invented — every field here exists in `tyre_master` /
 * `tyre_detail` and appears in the legacy INSERT / edit statements.
 *
 * <p>Not the "Tyre Allocation" fitment screen (truck/trailer ↔ tyre position assignment) — that is
 * a separate, not-yet-migrated legacy module under Operation. This is inventory only.
 */

/** One row of the list screen — the exact columns of `TyreQueryUtil.LIST`. */
export interface TyreListRow {
  readonly tyreId: number;
  readonly tyreNo: string;
  readonly guarantee: 'Y' | 'N';
  readonly guaranteeTill: string | null;
  readonly deliveryDate: string | null;
  /** String: the underlying column is `character varying`, not numeric. */
  readonly cost: string;
  readonly vendorCode: string;
  readonly vendorName: string;
}

/** One Repair Details row — `tyre_detail`. */
export interface TyreDetailRow {
  readonly tyreDetailId: number | null;
  readonly tyreId: number | null;
  readonly repairDate: string;
  /** Legacy's static choices: "Regular Maintenance" or "Repair". */
  readonly repairType: string;
  readonly repairCost: string;
}

/** Full record, as the backend's single-record fetch returns it — header plus Repair Details. */
export interface TyreDetail extends TyreListRow {
  readonly details: readonly TyreDetailRow[];
}

/** `{id, text}` pairs — the shape every legacy selectivity endpoint returned. */
export interface Option {
  readonly id: string;
  readonly text: string;
}

/** Legacy's static client-side repair-type choices — not a lookup query. */
export const REPAIR_TYPES: readonly string[] = ['Regular Maintenance', 'Repair'];

export function emptyTyreDetailRow(): TyreDetailRow {
  return {
    tyreDetailId: null,
    tyreId: null,
    repairDate: '',
    repairType: REPAIR_TYPES[0],
    repairCost: '',
  };
}
