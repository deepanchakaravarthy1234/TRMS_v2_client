import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';

import { API_BASE_URL } from '../../../core/config/api.config';
import { Option, TruckTrailerDetail, TruckTrailerListRow } from './truck-trailer.models';

/**
 * Data source for Truck-Trailer Mapping, wired to master-service through the gateway.
 *
 * <p>No mock data — every call reaches the real backend. `view()` folds the backend's combined
 * `mapping` + `tripCount` + `latestTripEta` response together, since the edit screen always needs
 * all three: the count decides whether the truck/trailer selects are locked, and the ETA bounds
 * how early a new `toDate` may be set.
 */
@Injectable({ providedIn: 'root' })
export class TruckTrailerService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = inject(API_BASE_URL);

  private get endpoint(): string {
    return `${this.baseUrl}/api/v1/master/truck-trailer-mappings`;
  }

  trucks(): Observable<readonly Option[]> {
    return this.http.get<readonly Option[]>(`${this.endpoint}/trucks`);
  }

  trailers(): Observable<readonly Option[]> {
    return this.http.get<readonly Option[]>(`${this.endpoint}/trailers`);
  }

  list(): Observable<readonly TruckTrailerListRow[]> {
    return this.http
      .get<TruckTrailerResultBean>(this.endpoint)
      .pipe(map((response) => response.list ?? []));
  }

  view(mappingId: number): Observable<MappingView> {
    return this.http.get<TruckTrailerResultBean>(`${this.endpoint}/${mappingId}`).pipe(
      map((response) => ({
        mapping: response.mapping,
        tripCount: response.tripCount,
        latestTripEta: response.latestTripEta,
      })),
    );
  }

  create(mapping: TruckTrailerDetail): Observable<TruckTrailerDetail> {
    return this.http
      .post<TruckTrailerResultBean>(this.endpoint, toRequest(mapping))
      .pipe(map((response) => response.mapping));
  }

  update(mapping: TruckTrailerDetail): Observable<TruckTrailerDetail> {
    return this.http
      .put<TruckTrailerResultBean>(`${this.endpoint}/${mapping.truckTrailerMappingId}`, toRequest(mapping))
      .pipe(map((response) => response.mapping));
  }

  /** Rejected with 409 when trips are still planned against the mapping. */
  delete(mappingId: number): Observable<void> {
    return this.http.delete<void>(`${this.endpoint}/${mappingId}`);
  }
}

/** What `view()` hands back — the mapping plus the state that drives the edit screen's lock. */
export interface MappingView {
  readonly mapping: TruckTrailerDetail;
  readonly tripCount: number;
  readonly latestTripEta: string | null;
}

/**
 * Mirrors `TruckTrailerResultBean` on the backend. Keep in step with
 * `com.Trms.master.trucktrailer.TruckTrailerResultBean` — a rename there yields `undefined` here.
 */
interface TruckTrailerResultBean {
  readonly success: boolean;
  readonly message: string | null;
  readonly list: readonly TruckTrailerListRow[];
  readonly mapping: TruckTrailerDetail;
  readonly truckTrailerMappingId: number | null;
  readonly tripCount: number;
  readonly latestTripEta: string | null;
}

/**
 * Maps the form's view model onto the request body.
 *
 * <p>`truckTrailerMappingId` is in the URL, so it is not sent; the display-only `truckName` /
 * `trailerName` are never read by the backend and are dropped here rather than sent for nothing.
 */
function toRequest(mapping: TruckTrailerDetail): Record<string, unknown> {
  return {
    truckId: mapping.truckId,
    trailerId: mapping.trailerId,
    fromDate: mapping.fromDate,
    toDate: mapping.toDate,
  };
}

export type { Option };
