import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';

import { API_BASE_URL } from '../../../core/config/api.config';
import {
  FuelDetail,
  GuidelineDetail,
  GuidelineListRow,
  MrgWeightBand,
  Option,
  RoadUserDetail,
} from './guideline.models';

/**
 * Data source for Guideline Values, wired to master-service through the gateway.
 *
 * <p>No mock data — every call reaches the real backend. `byId()` returns the full detail (header
 * plus every tab) in one round trip, matching how `GuidelineController.view` assembles it
 * server-side.
 */
@Injectable({ providedIn: 'root' })
export class GuidelineService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = inject(API_BASE_URL);

  private get endpoint(): string {
    return `${this.baseUrl}/api/v1/master/guideline-values`;
  }

  list(): Observable<readonly GuidelineListRow[]> {
    return this.http
      .get<GuidelineResultBean>(this.endpoint)
      .pipe(map((response) => response.list ?? []));
  }

  byId(guidelineValuesId: number): Observable<GuidelineDetail> {
    return this.http
      .get<GuidelineResultBean>(`${this.endpoint}/${guidelineValuesId}`)
      .pipe(map((response) => response.guideline));
  }

  /** Both From and To selects are populated from this one call, as in legacy. */
  locations(): Observable<readonly Option[]> {
    return this.http
      .get<readonly { id: number; text: string }[]>(`${this.endpoint}/locations`)
      .pipe(map((rows) => rows.map((r) => ({ id: String(r.id), text: r.text }))));
  }

  create(header: HeaderFields): Observable<GuidelineDetail> {
    return this.http
      .post<GuidelineResultBean>(this.endpoint, header)
      .pipe(map((response) => response.guideline));
  }

  update(guidelineValuesId: number, header: HeaderFields): Observable<GuidelineDetail> {
    return this.http
      .put<GuidelineResultBean>(`${this.endpoint}/${guidelineValuesId}`, header)
      .pipe(map((response) => response.guideline));
  }

  /** Cascades to fuel, mileage, road-user and MRG rows on the server — legacy orphaned them. */
  delete(guidelineValuesId: number): Observable<void> {
    return this.http.delete<void>(`${this.endpoint}/${guidelineValuesId}`);
  }

  saveFuel(guidelineValuesId: number, fuel: FuelDetail): Observable<void> {
    return this.http.put<void>(`${this.endpoint}/${guidelineValuesId}/fuel`, fuel);
  }

  saveRoadUser(guidelineValuesId: number, roadUser: RoadUserDetail): Observable<void> {
    return this.http.put<void>(`${this.endpoint}/${guidelineValuesId}/road-user`, roadUser);
  }

  /**
   * Replaces the header's whole driver/cost row set. Legacy's per-header mileage update collapsed
   * every driver row to the same value — see `GuidelineQueryUtil` — so this is a full replace, not
   * a partial patch.
   */
  saveMileage(guidelineValuesId: number, driverIds: readonly string[], cost: number): Observable<void> {
    return this.http.put<void>(`${this.endpoint}/${guidelineValuesId}/mileage`, { driverIds, cost });
  }

  mrgBands(guidelineValuesId: number): Observable<readonly MrgWeightBand[]> {
    return this.http.get<readonly MrgWeightBand[]>(`${this.endpoint}/${guidelineValuesId}/mrg`);
  }

  addMrgBand(guidelineValuesId: number, band: MrgWeightBand): Observable<MrgWeightBand> {
    return this.http.post<MrgWeightBand>(`${this.endpoint}/${guidelineValuesId}/mrg`, band);
  }

  updateMrgBand(guidelineValuesId: number, band: MrgWeightBand): Observable<MrgWeightBand> {
    return this.http.put<MrgWeightBand>(
      `${this.endpoint}/${guidelineValuesId}/mrg/${band.mrgWeightId}`,
      band,
    );
  }

  deleteMrgBand(guidelineValuesId: number, mrgWeightId: number): Observable<void> {
    return this.http.delete<void>(`${this.endpoint}/${guidelineValuesId}/mrg/${mrgWeightId}`);
  }
}

/** The header-only fields the create/update endpoints accept — no id, no audit fields. */
export interface HeaderFields {
  readonly fromLocation: number | null;
  readonly toLocation: number | null;
  readonly breakevenRate: number | null;
  readonly breakevenMielage: number | null;
  readonly breakevenNoOfDays: number | null;
}

/**
 * Mirrors `GuidelineResultBean` on the backend. Keep in step with
 * `com.Trms.master.guideline.GuidelineResultBean` — a rename there yields `undefined` here.
 */
interface GuidelineResultBean {
  readonly success: boolean;
  readonly message: string | null;
  readonly list: readonly GuidelineListRow[];
  readonly guideline: GuidelineDetail;
  readonly guidelineValuesId: number | null;
}
