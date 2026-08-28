import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';

import { API_BASE_URL } from '../../../core/config/api.config';
import { ExpenseTypeRecord } from './expense-type.models';

/**
 * Data source for Expense Type, wired to master-service through the gateway. No mock data — every
 * call reaches the real backend.
 */
@Injectable({ providedIn: 'root' })
export class ExpenseTypeService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = inject(API_BASE_URL);

  private get endpoint(): string {
    return `${this.baseUrl}/api/v1/master/expense-types`;
  }

  list(): Observable<readonly ExpenseTypeRecord[]> {
    return this.http
      .get<ExpenseTypeResultBean>(this.endpoint)
      .pipe(map((response) => response.list ?? []));
  }

  byId(expenceTypeId: number): Observable<ExpenseTypeRecord> {
    return this.http
      .get<ExpenseTypeResultBean>(`${this.endpoint}/${expenceTypeId}`)
      .pipe(map((response) => response.expenseType));
  }

  create(record: HeaderFields): Observable<ExpenseTypeRecord> {
    return this.http
      .post<ExpenseTypeResultBean>(this.endpoint, record)
      .pipe(map((response) => response.expenseType));
  }

  update(expenceTypeId: number, record: HeaderFields): Observable<ExpenseTypeRecord> {
    return this.http
      .put<ExpenseTypeResultBean>(`${this.endpoint}/${expenceTypeId}`, record)
      .pipe(map((response) => response.expenseType));
  }

  delete(expenceTypeId: number): Observable<void> {
    return this.http.delete<void>(`${this.endpoint}/${expenceTypeId}`);
  }
}

/** The fields the create/update endpoints accept — no id. */
export interface HeaderFields {
  readonly expenseTypeText: string;
  readonly status: 'Active' | 'InActive';
}

/**
 * Mirrors `ExpenseTypeResultBean` on the backend. Keep in step with
 * `com.Trms.master.expensetype.ExpenseTypeResultBean` — a rename there yields `undefined` here.
 */
interface ExpenseTypeResultBean {
  readonly success: boolean;
  readonly message: string | null;
  readonly list: readonly ExpenseTypeRecord[];
  readonly expenseType: ExpenseTypeRecord;
  readonly expenceTypeId: number | null;
}
