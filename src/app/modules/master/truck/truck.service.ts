import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map, of } from 'rxjs';

import { API_BASE_URL } from '../../../core/config/api.config';
import { Option, TruckDetail, TruckListRow, TruckLookups } from './truck.models';

/**
 * Data source for Truck Master, wired to master-service through the gateway.
 *
 * <p>The gateway routes `/api/v1/master/**` to master-service, so no gateway change was needed.
 * Requests carry the bearer token via `authInterceptor`; failures are normalised by
 * `errorInterceptor` into `ApiFailure`, and master-service's `GlobalExceptionHandler` already emits
 * the `{ timestamp, status, message, field? }` shape that interceptor reads.
 *
 * <p>Lookups are still local: the endpoints they need belong to services that do not exist yet —
 * drivers to hrms-service, vendors and fuel types to the remaining Master screens. They are marked
 * below and are the only mock data left in this file.
 */
@Injectable({ providedIn: 'root' })
export class TruckService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = inject(API_BASE_URL);

  private get endpoint(): string {
    return `${this.baseUrl}/api/v1/master/trucks`;
  }

  /**
   * Page of trucks.
   *
   * <p>The backend pages; this asks for a large first page because the list screen filters and
   * sorts client-side over the loaded set. A fleet is hundreds of rows, not millions. If that stops
   * being true, move sorting and paging server-side rather than raising this number.
   */
  list(search?: string): Observable<readonly TruckListRow[]> {
    let params = new HttpParams().set('page', 0).set('size', 200);
    if (search?.trim()) {
      params = params.set('search', search.trim());
    }

    return this.http
      .get<TruckResultBean>(this.endpoint, { params })
      .pipe(map((response) => response.list ?? []));
  }

  byId(truckId: number): Observable<TruckDetail> {
    return this.http
      .get<TruckResultBean>(`${this.endpoint}/${truckId}`)
      .pipe(map((response) => response.truck));
  }

  create(truck: TruckDetail): Observable<TruckDetail> {
    return this.http
      .post<TruckResultBean>(this.endpoint, toRequest(truck))
      .pipe(map((response) => response.truck));
  }

  update(truck: TruckDetail): Observable<TruckDetail> {
    return this.http
      .put<TruckResultBean>(`${this.endpoint}/${truck.truckId}`, toRequest(truck))
      .pipe(map((response) => response.truck));
  }

  /**
   * Removes the truck, as the legacy Delete button did.
   *
   * <p>Rejected with 409 when contracts, driver assignments or trailer mappings still reference
   * it — the message names them, and {@link deactivate} is the way through in that case.
   */
  delete(truckId: number): Observable<void> {
    return this.http.delete<void>(`${this.endpoint}/${truckId}`);
  }

  /** Takes the truck out of the active fleet but keeps the record and its history. */
  deactivate(truckId: number): Observable<void> {
    return this.http.post<void>(`${this.endpoint}/${truckId}/deactivate`, {});
  }

  /**
   * Dropdown options.
   *
   * <p>TODO: drivers from `GET /api/v1/hrms/employees?designation=DRIVER`, vendors and fuel types
   * from their own Master endpoints. Held locally until those services exist — this is the last
   * mock data on this screen.
   */
  lookups(): Observable<TruckLookups> {
    return of(LOCAL_LOOKUPS);
  }
}

/**
 * Mirrors `TruckResultBean` on the backend — the response envelope every Truck endpoint returns.
 *
 * <p>The field names come from legacy (`list`, not `content`; `truck` for the single record), which
 * is why every call above has to unwrap rather than reading the body directly. Keep this in step
 * with `com.Trms.master.truck.TruckResultBean`: a rename there silently yields `undefined` here,
 * because a missing JSON field is not a type error at runtime.
 */
interface TruckResultBean {
  readonly success: boolean;
  readonly message: string | null;
  /** List screen rows. Legacy's name for what a page API would call `content`. */
  readonly list: readonly TruckListRow[];
  /** Single record for the view / edit screens, and the echo returned after a write. */
  readonly truck: TruckDetail;
  readonly truckId: number | null;
  readonly page: number;
  readonly size: number;
  readonly totalElements: number;
  readonly totalPages: number;
}

/**
 * Maps the form's view model onto `TruckDtos.TruckRequest`.
 *
 * <p>The two differ deliberately: the request carries no `truckId` (it is in the URL) and no audit
 * fields, because the server stamps those from the authenticated principal. A client that could set
 * `createdBy` could forge an audit trail.
 */
function toRequest(truck: TruckDetail): Record<string, unknown> {
  return {
    licensePlate: truck.licensePlate,
    truckRegNo: truck.truckRegNo,
    model: truck.model,
    modelYear: truck.modelYear,
    chassisNo: truck.chassisNo,
    tag: truck.tag,
    company: truck.company,
    seatsNo: truck.seatsNo,
    doors: truck.doors,
    color: truck.color,
    transmission: truck.transmission,
    fuelType: truck.fuelType,
    emissions: truck.emissions,
    horsepower: truck.horsepower,
    horsepowerTaxation: truck.horsepowerTaxation,
    power: truck.power,
    truckAvgSpeed: truck.truckAvgSpeed,
    lastOdometer: truck.lastOdometer,
    catalogValue: truck.catalogValue,
    residualValue: truck.residualValue,
    currentDriverEmpId: truck.currentDriverEmpId || null,
    isActive: truck.isActive,
    contract: truck.contract,
  };
}

const LOCAL_LOOKUPS: TruckLookups = {
  drivers: [],
  // Read from legacy def_table (def_table_id / value), not guessed. An earlier version of this
  // list had 220 and 221 the wrong way round, which showed all 181 diesel trucks as "Petrol".
  // Replace with GET /api/v1/master/def-table?field=fuelType once that endpoint exists.
  fuelTypes: [
    { id: '220', text: 'Petrol' },
    { id: '221', text: 'Diesel' },
    { id: '222', text: 'Gasoline' },
    { id: '223', text: 'Electric' },
    { id: '224', text: 'Hybrid' },
  ],
  vendors: [],
  // From company_master. C0002 was missing before, so the 31 trucks belonging to it showed a
  // blank Company on the edit form and would have been saved back with it cleared.
  companies: [
    { id: 'C0001', text: 'INTER AFRICA' },
    { id: 'C0002', text: 'IAHF-TZ' },
  ],
};

export type { Option };
