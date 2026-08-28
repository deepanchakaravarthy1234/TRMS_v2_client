import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';

import { API_BASE_URL } from '../../../core/config/api.config';
import { AttendanceRow, CompanyOption } from './attendance.models';

/**
 * Data source for the Attendance Report, wired to master-service through the gateway.
 *
 * <p>No mock data — every call reaches the real backend. `companies()` reuses the exact endpoint
 * shape Employee Master already established; legacy had no equivalent (it derived the company from
 * the logged-in session instead of an explicit selector).
 */
@Injectable({ providedIn: 'root' })
export class AttendanceService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = inject(API_BASE_URL);

  private get endpoint(): string {
    return `${this.baseUrl}/api/v1/master/attendance`;
  }

  companies(): Observable<readonly CompanyOption[]> {
    return this.http.get<readonly CompanyOption[]>(`${this.endpoint}/companies`);
  }

  report(companyCode: string, year: number, month: number): Observable<readonly AttendanceRow[]> {
    const params = new HttpParams()
      .set('companyCode', companyCode)
      .set('year', year)
      .set('month', month);
    return this.http
      .get<AttendanceResultBean>(`${this.endpoint}/report`, { params })
      .pipe(map((response) => response.list ?? []));
  }

  /**
   * Downloads the same report as an .xlsx file — streamed directly from the backend rather than
   * legacy's write-to-a-server-path-then-return-a-URL pattern, so the browser just receives bytes.
   */
  exportReport(companyCode: string, year: number, month: number): Observable<Blob> {
    const params = new HttpParams()
      .set('companyCode', companyCode)
      .set('year', year)
      .set('month', month);
    return this.http.get(`${this.endpoint}/report/export`, { params, responseType: 'blob' });
  }
}

/**
 * Mirrors `AttendanceResultBean` on the backend. Keep in step with
 * `com.Trms.master.attendance.AttendanceResultBean` — a rename there yields `undefined` here.
 */
interface AttendanceResultBean {
  readonly success: boolean;
  readonly message: string | null;
  readonly list: readonly AttendanceRow[];
}
