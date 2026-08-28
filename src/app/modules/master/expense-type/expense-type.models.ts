/**
 * Contracts for the Expense Type screens, transcribed from `com.Trms.master.expensetype`
 * (`ExpenseTypeBean` / `ExpenseTypeQueryUtil`) rather than invented.
 *
 * <p>A flat lookup: an expense-type label and a status flag. Legacy's Edit/Update/Delete all
 * targeted the wrong table (`trailer`, copy-paste leftovers) — the new backend implements all four
 * operations fresh against `expence_type`, so this screen has real, working Edit/Delete that legacy
 * never did.
 */
export interface ExpenseTypeRecord {
  readonly expenceTypeId: number;
  readonly expenseTypeText: string;
  /** Legacy's static client-side choice, stored verbatim — not a lookup query. */
  readonly status: 'Active' | 'InActive';
}

/** Legacy's hardcoded `$scope.typeList` — not a lookup query. */
export const STATUS_OPTIONS: readonly ('Active' | 'InActive')[] = ['Active', 'InActive'];
