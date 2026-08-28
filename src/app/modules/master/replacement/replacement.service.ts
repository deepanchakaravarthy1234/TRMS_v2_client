import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';

import { API_BASE_URL } from '../../../core/config/api.config';
import { Option, ReplacementRecord } from './replacement.models';

/**
 * Data source for Replacement Planner, wired to master-service through the gateway. No mock data —
 * every call reaches the real backend.
 */
@Injectable({ providedIn: 'root' })
export class ReplacementService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = inject(API_BASE_URL);

  private get endpoint(): string {
    return `${this.baseUrl}/api/v1/master/replacement-planner`;
  }

  list(): Observable<readonly ReplacementRecord[]> {
    return this.http
      .get<ReplacementResultBean>(this.endpoint)
      .pipe(map((response) => response.list ?? []));
  }

  byId(replacementId: number): Observable<ReplacementRecord> {
    return this.http
      .get<ReplacementResultBean>(`${this.endpoint}/${replacementId}`)
      .pipe(map((response) => response.replacement));
  }

  items(): Observable<readonly Option[]> {
    return this.http.get<readonly Option[]>(`${this.endpoint}/items`);
  }

  departments(): Observable<readonly Option[]> {
    return this.http.get<readonly Option[]>(`${this.endpoint}/departments`);
  }

  create(record: HeaderFields): Observable<ReplacementRecord> {
    return this.http
      .post<ReplacementResultBean>(this.endpoint, record)
      .pipe(map((response) => response.replacement));
  }

  update(replacementId: number, record: HeaderFields): Observable<ReplacementRecord> {
    return this.http
      .put<ReplacementResultBean>(`${this.endpoint}/${replacementId}`, record)
      .pipe(map((response) => response.replacement));
  }

  delete(replacementId: number): Observable<void> {
    return this.http.delete<void>(`${this.endpoint}/${replacementId}`);
  }
}

/** The fields the create/update endpoints accept — no id, no code, no audit fields. */
export interface HeaderFields {
  readonly itemCategoryId: string | null;
  readonly replacementValue: string | null;
  readonly warrantyTill: string | null;
  readonly lifeTime: string | null;
  readonly replacementRemainder: string | null;
  readonly deptCode: string | null;
}

/**
 * Mirrors `ReplacementResultBean` on the backend. Keep in step with
 * `com.Trms.master.replacement.ReplacementResultBean` — a rename there yields `undefined` here.
 */
interface ReplacementResultBean {
  readonly success: boolean;
  readonly message: string | null;
  readonly list: readonly ReplacementRecord[];
  readonly replacement: ReplacementRecord;
  readonly replacementId: number | null;
}
