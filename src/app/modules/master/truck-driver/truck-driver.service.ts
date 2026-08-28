import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';

import { API_BASE_URL } from '../../../core/config/api.config';
import {
  DriverOption,
  TruckDriverDetail,
  TruckDriverListRow,
  TruckOption,
} from './truck-driver.models';

/**
 * Data source for Truck-Driver Mapping, wired to master-service through the gateway.
 *
 * <p>No mock data — every call reaches the real backend. `view()` folds the backend's combined
 * `mapping` + `tripCount` + `tripStarted` response together, since the edit screen needs all
 * three at once: the count decides whether delete is even possible, and `tripStarted` is legacy's
 * `checkEdit` guard.
 */
@Injectable({ providedIn: 'root' })
export class TruckDriverService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = inject(API_BASE_URL);

  private get endpoint(): string {
    return `${this.baseUrl}/api/v1/master/truck-driver-mappings`;
  }

  trucks(): Observable<readonly TruckOption[]> {
    return this.http.get<readonly TruckOption[]>(`${this.endpoint}/trucks`);
  }

  /** Both driver selects are populated from this one call, as in legacy. */
  drivers(): Observable<readonly DriverOption[]> {
    return this.http.get<readonly DriverOption[]>(`${this.endpoint}/drivers`);
  }

  list(): Observable<readonly TruckDriverListRow[]> {
    return this.http
      .get<TruckDriverResultBean>(this.endpoint)
      .pipe(map((response) => response.list ?? []));
  }

  view(mappingId: number): Observable<MappingView> {
    return this.http.get<TruckDriverResultBean>(`${this.endpoint}/${mappingId}`).pipe(
      map((response) => ({
        mapping: response.mapping,
        tripCount: response.tripCount,
        tripStarted: response.tripStarted,
      })),
    );
  }

  create(mapping: TruckDriverDetail): Observable<TruckDriverDetail> {
    return this.http
      .post<TruckDriverResultBean>(this.endpoint, toRequest(mapping))
      .pipe(map((response) => response.mapping));
  }

  update(mapping: TruckDriverDetail): Observable<TruckDriverDetail> {
    return this.http
      .put<TruckDriverResultBean>(
        `${this.endpoint}/${mapping.truckDriverMappingId}`,
        toRequest(mapping),
      )
      .pipe(map((response) => response.mapping));
  }

  /** Rejected with 409 when trips are still planned against the mapping. */
  delete(mappingId: number): Observable<void> {
    return this.http.delete<void>(`${this.endpoint}/${mappingId}`);
  }
}

/** What `view()` hands back — the mapping plus the state the edit screen reacts to. */
export interface MappingView {
  readonly mapping: TruckDriverDetail;
  readonly tripCount: number;
  readonly tripStarted: boolean;
}

/**
 * Mirrors `TruckDriverResultBean` on the backend. Keep in step with
 * `com.Trms.master.truckdriver.TruckDriverResultBean` — a rename there yields `undefined` here.
 */
interface TruckDriverResultBean {
  readonly success: boolean;
  readonly message: string | null;
  readonly list: readonly TruckDriverListRow[];
  readonly mapping: TruckDriverDetail;
  readonly truckDriverMappingId: number | null;
  readonly tripCount: number;
  readonly tripStarted: boolean;
}

/**
 * Maps the form's view model onto the request body.
 *
 * <p>`secDriverId` is sent as `null`, never `''`. That distinction is the whole bug this module
 * had to fix: legacy sent the empty string, the backend compared `sec_emp_id = ''`, and it matched
 * every row with no secondary driver — so no mapping could be saved without one. The backend
 * normalises blanks too, but there is no reason to send a value it has to undo.
 */
function toRequest(mapping: TruckDriverDetail): Record<string, unknown> {
  const secDriverId = mapping.secDriverId?.trim();
  return {
    truckId: mapping.truckId,
    driverId: mapping.driverId,
    secDriverId: secDriverId ? secDriverId : null,
    fromDate: mapping.fromDate,
    toDate: mapping.toDate,
  };
}
