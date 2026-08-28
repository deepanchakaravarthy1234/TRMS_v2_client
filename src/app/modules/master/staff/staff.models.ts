/**
 * Contracts for the Staff Master screen, transcribed from the legacy
 * `com.trms.master.staffMaster` package. Despite its position on the Master menu, this is not an
 * employee master — it is a two-column cross reference between an IAHS employee code and the
 * matching TRMS `employee_master` record.
 */

/** {id, text} pair — an employee not yet mapped to an IAHS code. */
export interface Option {
  readonly id: string;
  readonly text: string;
}

/** One row of the list screen — the exact projection of legacy `list`. */
export interface StaffListRow {
  readonly iahsEmpCode: string;
  /** "empId-empName", or null when the mapped emp_id no longer exists in employee_master. */
  readonly trmsDisplay: string | null;
}
