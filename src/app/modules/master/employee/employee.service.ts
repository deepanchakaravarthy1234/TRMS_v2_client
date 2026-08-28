import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';

import { API_BASE_URL } from '../../../core/config/api.config';
import { EmployeeDetail, EmployeeListRow, Option } from './employee.models';

/**
 * Data source for Employee Master, wired to master-service through the gateway.
 *
 * <p>No mock data — every call reaches the real backend. Unlike Truck and Trailer, the list here
 * is genuinely paginated server-side: legacy's own list query returned every employee with no
 * `LIMIT`, and at HR-table scale that habit is worth not repeating.
 */
@Injectable({ providedIn: 'root' })
export class EmployeeService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = inject(API_BASE_URL);

  private get endpoint(): string {
    return `${this.baseUrl}/api/v1/master/employees`;
  }

  /**
   * @param status 'Y' for active, 'N' for inactive, omitted for every employee — replaces
   *     legacy's three separate list queries (two of which target tables this schema does not
   *     have) with one filter on the query that actually works.
   */
  list(status?: 'Y' | 'N', page = 0, size = 20): Observable<EmployeePage> {
    let params = new HttpParams().set('page', page).set('size', size);
    if (status) {
      params = params.set('status', status);
    }
    return this.http.get<EmployeeResultBean>(this.endpoint, { params }).pipe(
      map((response) => ({
        rows: response.list ?? [],
        totalElements: response.totalElements,
        totalPages: response.totalPages,
      })),
    );
  }

  byId(empId: string): Observable<EmployeeDetail> {
    return this.http
      .get<EmployeeResultBean>(`${this.endpoint}/${empId}`)
      .pipe(map((response) => response.employee));
  }

  /** The id the Add screen pre-fills. Not user-editable — see the backend service note. */
  nextEmployeeId(): Observable<string> {
    return this.http.get(`${this.endpoint}/next-id`, { responseType: 'text' });
  }

  companies(): Observable<readonly Option[]> {
    return this.http.get<readonly Option[]>(`${this.endpoint}/companies`);
  }

  branches(): Observable<readonly Option[]> {
    return this.http.get<readonly Option[]>(`${this.endpoint}/branches`);
  }

  departments(): Observable<readonly Option[]> {
    return this.http.get<readonly Option[]>(`${this.endpoint}/departments`);
  }

  designations(): Observable<readonly Option[]> {
    return this.http.get<readonly Option[]>(`${this.endpoint}/designations`);
  }

  grades(): Observable<readonly Option[]> {
    return this.http.get<readonly Option[]>(`${this.endpoint}/grades`);
  }

  employeeTypes(): Observable<readonly Option[]> {
    return this.http.get<readonly Option[]>(`${this.endpoint}/employee-types`);
  }

  create(employee: EmployeeDetail): Observable<EmployeeDetail> {
    return this.http
      .post<EmployeeResultBean>(this.endpoint, toRequest(employee))
      .pipe(map((response) => response.employee));
  }

  update(employee: EmployeeDetail): Observable<EmployeeDetail> {
    return this.http
      .put<EmployeeResultBean>(`${this.endpoint}/${employee.empId}`, toRequest(employee))
      .pipe(map((response) => response.employee));
  }
}

export interface EmployeePage {
  readonly rows: readonly EmployeeListRow[];
  readonly totalElements: number;
  readonly totalPages: number;
}

/**
 * Mirrors `EmployeeResultBean` on the backend. Keep in step with
 * `com.Trms.master.employee.EmployeeResultBean` — a rename there yields `undefined` here.
 */
interface EmployeeResultBean {
  readonly success: boolean;
  readonly message: string | null;
  readonly list: readonly EmployeeListRow[];
  readonly employee: EmployeeDetail;
  readonly empId: string | null;
  readonly page: number;
  readonly size: number;
  readonly totalElements: number;
  readonly totalPages: number;
}

/**
 * Maps the form's view model onto the request body.
 *
 * <p>`empId` is in the URL on update and server-generated on create, so it is never sent; a
 * blank `password` is sent as-is and the backend reads that as "leave it unchanged" — see
 * `EmployeeServiceImpl.update`.
 */
function toRequest(employee: EmployeeDetail): Record<string, unknown> {
  return {
    firstName: employee.firstName,
    middleName: employee.middleName,
    surname: employee.surname,
    gender: employee.gender || null,
    dateOfBirth: employee.dateOfBirth,
    dateOfJoin: employee.dateOfJoin,
    email: employee.email || null,
    contactNo: employee.contactNo || null,
    password: employee.password,
    status: employee.status,
    designationCode: employee.designationCode,
    deptCode: employee.deptCode,
    gradeId: employee.gradeId,
    employeeTypeId: employee.employeeTypeId,
    companyCode: employee.companyCode,
    branchId: employee.branchId,
    salaryCurrency: employee.salaryCurrency || null,
    workLocation: employee.workLocation || null,
    workCountry: employee.workCountry || null,
    insuranceNo: employee.insuranceNo || null,
    uanNo: employee.uanNo || null,
    esicCode: employee.esicCode || null,
    epfNo: employee.epfNo || null,
    fixedGross: employee.fixedGross,
    isEmailExempted: employee.isEmailExempted,
    relievingDate: employee.relievingDate || null,
  };
}
