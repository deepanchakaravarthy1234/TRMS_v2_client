/**
 * Contracts for the Replacement Planner screens, transcribed from `com.Trms.master.replacement`
 * (`ReplacementBean` / `ReplacementQueryUtil`) rather than invented.
 *
 * <p>Despite the name, this is a manual reminder log — pick a generic item category, enter a
 * warranty/lifetime/reminder date, a replacement cost, and which department to alert. There is no
 * age/mileage/depreciation calculation and no link to trucks/trailers/tyres; legacy never had that
 * logic either. List and single-record fetches return the same shape, so one interface covers both.
 */
export interface ReplacementRecord {
  readonly replacementId: number;
  /** Auto-generated on create (e.g. "RP0007"); never editable. */
  readonly replacementCode: string | null;
  readonly itemCategoryId: string | null;
  /** Resolved display name — null if the category no longer exists (see the data-gap note below). */
  readonly itemCategoryName: string | null;
  readonly replacementValue: string | null;
  /** ISO datetime. */
  readonly warrantyTill: string | null;
  /** ISO datetime — legacy's "Approximate LifeTime". */
  readonly lifeTime: string | null;
  /** ISO datetime — legacy's "Replacement Reminder". */
  readonly replacementRemainder: string | null;
  /** "Alert Sent To" — a `department_master.dept_code`. */
  readonly deptCode: string | null;
}

/** `{id, text}` pairs — the shape every legacy selectivity endpoint returned. */
export interface Option {
  readonly id: string;
  readonly text: string;
}

export function emptyReplacementRecord(): ReplacementRecord {
  return {
    replacementId: 0,
    replacementCode: null,
    itemCategoryId: null,
    itemCategoryName: null,
    replacementValue: null,
    warrantyTill: null,
    lifeTime: null,
    replacementRemainder: null,
    deptCode: null,
  };
}
