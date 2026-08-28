import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';

import { API_BASE_URL } from '../../../core/config/api.config';
import { Option, StaffListRow } from './staff.models';

/**
 * Data source for Staff Master, wired to master-service through the gateway.
 *
 * <p>No mock data — every call reaches the real backend. There is no update or view: the legacy
 * screen never had one, only add, list and delete — see the backend `StaffController` note.
 */
@Injectable({ providedIn: 'root' })
export class StaffService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = inject(API_BASE_URL);

  private get endpoint(): string {
    return `${this.baseUrl}/api/v1/master/staff-mappings`;
  }

  /** Employees not yet mapped to an IAHS code — the Add screen's dropdown source. */
  unmappedEmployees(): Observable<readonly Option[]> {
    return this.http.get<readonly Option[]>(`${this.endpoint}/employees`);
  }

  list(): Observable<readonly StaffListRow[]> {
    return this.http
      .get<StaffResultBean>(this.endpoint)
      .pipe(map((response) => response.list ?? []));
  }

  create(iahsEmpCode: string, trmsEmpCode: string): Observable<void> {
    return this.http.post<void>(this.endpoint, { iahsEmpCode, trmsEmpCode });
  }

  /** Rejected with 404 if the code is not currently mapped. */
  delete(iahsEmpCode: string): Observable<void> {
    return this.http.delete<void>(`${this.endpoint}/${encodeURIComponent(iahsEmpCode)}`);
  }
}

/**
 * Mirrors `StaffResultBean` on the backend. Keep in step with
 * `com.Trms.master.staff.StaffResultBean` — a rename there yields `undefined` here.
 */
interface StaffResultBean {
  readonly success: boolean;
  readonly message: string | null;
  readonly list: readonly StaffListRow[];
}
