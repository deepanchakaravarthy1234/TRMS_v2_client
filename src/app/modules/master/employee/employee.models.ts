/**
 * Contracts for the Employee Master core-profile screens, transcribed from the legacy
 * `com.trms.master.employeeAdminMaster` package — every field here is a column of
 * `employee_master` that the ported `INSERT_EMPLOY`/`UPDATE_EMPLOYEE` actually write. The 13 tab
 * popups legacy's Add screen opens (family, education, documents, nomination…) are not part of
 * this build; see the scoping note in the backend's `EmployeeServiceImpl`.
 */

/** {id, text} pair — company, branch, department, designation, grade, employee type. */
export interface Option {
  readonly id: string;
  readonly text: string;
}

/** One row of the list screen. */
export interface EmployeeListRow {
  readonly empId: string;
  readonly firstName: string;
  readonly middleName: string | null;
  readonly surname: string | null;
  /** 'Y' or 'N', as stored — see the backend `EmployeeBean` note on why this isn't a boolean. */
  readonly status: string;
  readonly dateOfJoin: string | null;
  readonly designationCode: string | null;
  readonly designationName: string | null;
  readonly deptCode: string | null;
  readonly deptName: string | null;
  readonly branchName: string | null;
  readonly gradeId: number | null;
  readonly gradeName: string | null;
  readonly employeeTypeId: number | null;
  readonly employeeTypeName: string | null;
}

/** The full core-profile record. `password` is write-only — a loaded record never carries one. */
export interface EmployeeDetail {
  readonly empId: string | null;
  readonly firstName: string;
  readonly middleName: string;
  readonly surname: string;
  readonly gender: string;
  readonly dateOfBirth: string;
  readonly dateOfJoin: string;
  readonly email: string;
  readonly contactNo: string;
  /** Set to change the password; blank on update means "leave it as it was". */
  readonly password: string;
  readonly status: 'Y' | 'N';
  readonly designationCode: string;
  readonly designationName: string | null;
  readonly deptCode: string;
  readonly deptName: string | null;
  readonly gradeId: number | null;
  readonly gradeName: string | null;
  readonly employeeTypeId: number | null;
  readonly employeeTypeName: string | null;
  readonly companyCode: string;
  readonly companyName: string | null;
  readonly branchId: string;
  readonly branchName: string | null;
  readonly salaryCurrency: string;
  readonly workLocation: string;
  readonly workCountry: string;

  /* Plain optional columns on the same row — no join, none required in legacy either. */
  readonly insuranceNo: string;
  readonly uanNo: string;
  readonly esicCode: string;
  readonly epfNo: string;
  readonly fixedGross: number | null;
  readonly isEmailExempted: 'Y' | 'N';
  /** ISO date string, or empty when the employee has not left. */
  readonly relievingDate: string;
}

export function emptyEmployee(): EmployeeDetail {
  return {
    empId: null,
    firstName: '',
    middleName: '',
    surname: '',
    gender: '',
    dateOfBirth: '',
    dateOfJoin: '',
    email: '',
    contactNo: '',
    password: '',
    status: 'Y',
    designationCode: '',
    designationName: null,
    deptCode: '',
    deptName: null,
    gradeId: null,
    gradeName: null,
    employeeTypeId: null,
    employeeTypeName: null,
    companyCode: '',
    companyName: null,
    branchId: '',
    branchName: null,
    salaryCurrency: '',
    workLocation: '',
    workCountry: '',
    insuranceNo: '',
    uanNo: '',
    esicCode: '',
    epfNo: '',
    fixedGross: null,
    isEmailExempted: 'N',
    relievingDate: '',
  };
}
