import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';

import { API_BASE_URL } from '../../../core/config/api.config';
import { Option, TyreDetail, TyreDetailRow, TyreListRow } from './tyre.models';

/**
 * Data source for Tyre Master, wired to master-service through the gateway. No mock data — every
 * call reaches the real backend.
 */
@Injectable({ providedIn: 'root' })
export class TyreService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = inject(API_BASE_URL);

  private get endpoint(): string {
    return `${this.baseUrl}/api/v1/master/tyres`;
  }

  list(search?: string): Observable<readonly TyreListRow[]> {
    let params = new HttpParams().set('page', 0).set('size', 200);
    if (search?.trim()) {
      params = params.set('search', search.trim());
    }

    return this.http
      .get<TyreResultBean>(this.endpoint, { params })
      .pipe(map((response) => response.list ?? []));
  }

  byId(tyreId: number): Observable<TyreDetail> {
    return this.http.get<TyreResultBean>(`${this.endpoint}/${tyreId}`).pipe(map((r) => r.tyre));
  }

  vendors(): Observable<readonly Option[]> {
    return this.http.get<readonly Option[]>(`${this.endpoint}/vendors`);
  }

  create(header: HeaderFields): Observable<TyreDetail> {
    return this.http.post<TyreResultBean>(this.endpoint, header).pipe(map((r) => r.tyre));
  }

  update(tyreId: number, header: HeaderFields): Observable<TyreDetail> {
    return this.http
      .put<TyreResultBean>(`${this.endpoint}/${tyreId}`, header)
      .pipe(map((r) => r.tyre));
  }

  /** Cascades to Repair Details rows on the server, matching legacy's own delete order. */
  delete(tyreId: number): Observable<void> {
    return this.http.delete<void>(`${this.endpoint}/${tyreId}`);
  }

  addDetail(tyreId: number, detail: TyreDetailRow): Observable<TyreDetailRow> {
    return this.http.post<TyreDetailRow>(`${this.endpoint}/${tyreId}/details`, detail);
  }

  updateDetail(tyreId: number, detail: TyreDetailRow): Observable<TyreDetailRow> {
    return this.http.put<TyreDetailRow>(
      `${this.endpoint}/${tyreId}/details/${detail.tyreDetailId}`,
      detail,
    );
  }

  deleteDetail(tyreId: number, tyreDetailId: number): Observable<void> {
    return this.http.delete<void>(`${this.endpoint}/${tyreId}/details/${tyreDetailId}`);
  }
}

/** The header-only fields the create/update endpoints accept — no id, no audit fields. */
export interface HeaderFields {
  readonly tyreNo: string;
  readonly guarantee: 'Y' | 'N';
  readonly guaranteeTill: string | null;
  readonly deliveryDate: string | null;
  readonly cost: string;
  readonly vendorCode: string;
}

/**
 * Mirrors `TyreResultBean` on the backend. Keep in step with `com.Trms.master.tyre.TyreResultBean`
 * — a rename there yields `undefined` here.
 */
interface TyreResultBean {
  readonly success: boolean;
  readonly message: string | null;
  readonly list: readonly TyreListRow[];
  readonly tyre: TyreDetail;
  readonly tyreId: number | null;
  readonly page: number;
  readonly size: number;
  readonly totalElements: number;
  readonly totalPages: number;
}
