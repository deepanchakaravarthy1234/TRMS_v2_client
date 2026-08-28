import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, of } from 'rxjs';

import { API_BASE_URL } from '../../core/config/api.config';
import {
  AvailableTruckRow,
  DashboardRoles,
  LogMasterRow,
  OngoingTripRow,
  PendingInvoiceRow,
  UnallocatedBookingRow,
  UtilisationSummary,
} from './dashboard.models';
import { DashboardMetrics } from './dashboard.metrics';

/**
 * True while any dashboard data is served from the mock block at the bottom of this file.
 *
 * <p>Exported so it is greppable and so the UI can badge itself honestly — see the "Sample data"
 * chip in the dashboard header. Flip to `false` as the real calls land.
 */
export const USING_MOCK_DATA = true;

/**
 * Data source for the dashboard.
 *
 * <h2>Why this is mock data today</h2>
 *
 * <p>The safeenBT services that would serve it are still skeletons: `master-service`,
 * `operation-service`, `finance-service` and `commercial-service` each contain exactly one
 * controller — `ResourceAccessController`, a JWT-protected health ping at
 * `GET /api/v1/<path>/resource`. Their own `CLAUDE.md` says so outright: "The 14 business services
 * are currently skeletons … Business logic is added later."
 *
 * <p>Every method below is shaped as though the call were real: it returns an `Observable` of the
 * final view model, so swapping `of(MOCK_X)` for `this.http.get<…>(…)` is the entire change and no
 * caller moves. Each carries the endpoint it is waiting on — the legacy one where the panel is a
 * port, and the intended safeenBT route where it is new.
 */
@Injectable({ providedIn: 'root' })
export class DashboardService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = inject(API_BASE_URL);

  // ------------------------------------------------------------------- roles

  /**
   * Legacy: department flags inside `GET {tenant}/app/dashboard/list`, plus
   * `POST {tenant}/app/dashboard/isDriverUser`.
   *
   * <p>Returns the admin view so every panel is visible while the backend is pending; an
   * all-false response would render an empty page and read as broken.
   */
  roles(): Observable<DashboardRoles> {
    return of({
      adminDept: true,
      accountDept: true,
      operationDept: true,
      isDriver: false,
      driverId: null,
    });
  }

  // --------------------------------------------------------------- analytics

  /** TODO: `GET ${baseUrl}/api/v1/operations/dashboard/metrics`. New — no legacy equivalent. */
  metrics(): Observable<DashboardMetrics> {
    return of(MOCK_METRICS);
  }

  // ------------------------------------------------- legacy operational panels

  /** Legacy: `loginList` from `GET {tenant}/app/dashboard/list`. */
  logMaster(): Observable<readonly LogMasterRow[]> {
    return of(MOCK_LOG_MASTER);
  }

  /** Legacy: `GET {tenant}/app/dashboard/getTrucksAvailableForBookings`. */
  availableTrucks(): Observable<readonly AvailableTruckRow[]> {
    return of(MOCK_AVAILABLE_TRUCKS);
  }

  /** Legacy: `deliveryconfirmedList` from `GET {tenant}/app/dashboard/list`. */
  pendingInvoices(): Observable<readonly PendingInvoiceRow[]> {
    return of(MOCK_PENDING_INVOICES);
  }

  /** Legacy: `bookingwithoutAllocation` from `GET {tenant}/app/dashboard/list`. */
  unallocatedBookings(): Observable<readonly UnallocatedBookingRow[]> {
    return of(MOCK_UNALLOCATED);
  }

  /** Legacy: `tripList` from `GET {tenant}/app/dashboard/list`. */
  ongoingTrips(): Observable<readonly OngoingTripRow[]> {
    return of(MOCK_ONGOING_TRIPS);
  }

  /** Legacy: `GET {tenant}/app/dashboard/getAllTruckPerformanceList`. */
  utilisationSummary(): Observable<UtilisationSummary> {
    return of(MOCK_UTILISATION);
  }

  /** Legacy: `POST {tenant}/driverSchedule/driverSelectiviry`. */
  drivers(): Observable<readonly { id: string; text: string }[]> {
    return of(MOCK_DRIVERS);
  }

  /**
   * Legacy: `POST {tenant}/app/dashboard/ExportExcel` with `{year, week, startDate, endDate}`.
   *
   * <p>Deliberately not stubbed: a download is a side effect, and silently doing nothing on click
   * would be worse than saying the endpoint is missing.
   */
  weeklyReportUrl(year: number, week: number): string {
    return `${this.baseUrl}/api/v1/mis/reports/weekly?year=${year}&week=${week}`;
  }
}

/* =====================================================================
   MOCK DATA — delete this block once the endpoints above are live.
   Values are plausible for a ~40-truck East African haulage fleet so the
   layout is reviewable at realistic magnitudes; none of it is real.
   ===================================================================== */

const MOCK_METRICS: DashboardMetrics = {
  kpis: [
    {
      id: 'total-trucks', label: 'Total Trucks', value: 42, change: 4.8, riseIsGood: true,
      icon: 'truck', tone: 'primary', trend: [36, 37, 37, 39, 40, 41, 42],
    },
    {
      id: 'active-trucks', label: 'Active Trucks', value: 31, change: 6.9, riseIsGood: true,
      icon: 'truck-active', tone: 'positive', trend: [24, 26, 27, 26, 29, 30, 31],
    },
    {
      id: 'inactive-trucks', label: 'Inactive Trucks', value: 11, change: -8.3, riseIsGood: false,
      icon: 'truck-idle', tone: 'neutral', trend: [12, 11, 10, 13, 11, 11, 11],
    },
    {
      id: 'total-drivers', label: 'Total Drivers', value: 58, change: 3.6, riseIsGood: true,
      icon: 'driver', tone: 'primary', trend: [52, 53, 54, 55, 56, 57, 58],
    },
    {
      id: 'active-trips', label: 'Active Trips', value: 27, change: 12.5, riseIsGood: true,
      icon: 'route', tone: 'accent', trend: [18, 20, 22, 21, 24, 26, 27],
    },
    {
      id: 'completed-trips', label: 'Completed Trips', value: 184, change: 9.2, riseIsGood: true,
      icon: 'check', tone: 'positive', trend: [140, 148, 155, 161, 170, 177, 184],
    },
    {
      id: 'pending-requests', label: 'Pending Requests', value: 9, change: 22.0, riseIsGood: false,
      icon: 'clock', tone: 'warning', trend: [5, 6, 6, 7, 8, 8, 9],
    },
    {
      id: 'maintenance-due', label: 'Maintenance Due', value: 6, change: 20.0, riseIsGood: false,
      icon: 'wrench', tone: 'danger', trend: [3, 4, 4, 5, 5, 6, 6],
    },
  ],

  fleetActivity: [
    {
      name: 'Trips dispatched',
      color: '#3538f5',
      points: [
        { label: 'Mon', value: 22 }, { label: 'Tue', value: 28 }, { label: 'Wed', value: 25 },
        { label: 'Thu', value: 34 }, { label: 'Fri', value: 39 }, { label: 'Sat', value: 30 },
        { label: 'Sun', value: 18 },
      ],
    },
    {
      name: 'Trips completed',
      color: '#f97316',
      points: [
        { label: 'Mon', value: 18 }, { label: 'Tue', value: 24 }, { label: 'Wed', value: 23 },
        { label: 'Thu', value: 29 }, { label: 'Fri', value: 33 }, { label: 'Sat', value: 27 },
        { label: 'Sun', value: 15 },
      ],
    },
  ],

  tripStatistics: {
    name: 'Trips per week',
    color: '#3538f5',
    points: [
      { label: 'W31', value: 118 }, { label: 'W32', value: 132 }, { label: 'W33', value: 126 },
      { label: 'W34', value: 149 }, { label: 'W35', value: 161 }, { label: 'W36', value: 154 },
      { label: 'W37', value: 178 }, { label: 'W38', value: 184 },
    ],
  },

  vehicleStatus: [
    { label: 'On the way', value: 19, color: '#3538f5' },
    { label: 'Waiting for cargo', value: 7, color: '#7cb5ec' },
    { label: 'At border', value: 5, color: '#f97316' },
    { label: 'In workshop', value: 6, color: '#ef4444' },
    { label: 'Idle', value: 5, color: '#cbd5e1' },
  ],

  utilisation: [
    { label: 'KCJ 165A', sublabel: 'J. Mwangi', percent: 92, color: '#3538f5' },
    { label: 'KCP 869M', sublabel: 'S. Otieno', percent: 84, color: '#3538f5' },
    { label: 'KCJ 214K', sublabel: 'A. Wanjiru', percent: 76, color: '#f97316' },
    { label: 'KCJ 198K', sublabel: 'D. Kamau', percent: 61, color: '#f97316' },
    { label: 'KCP 850M', sublabel: 'P. Njoroge', percent: 43, color: '#cbd5e1' },
  ],

  maintenance: [
    { label: 'Up to date', value: 28, color: '#10b981' },
    { label: 'Due soon', value: 8, color: '#f59e0b' },
    { label: 'Overdue', value: 6, color: '#ef4444' },
  ],

  activity: [
    {
      id: 'a1', title: 'Trip KCJ 165A/2018/16 crossed border',
      detail: 'Malaba — gate-out confirmed', time: '12 min ago', severity: 'success',
    },
    {
      id: 'a2', title: 'Maintenance overdue on KCJ 198K',
      detail: 'Service interval exceeded by 1,240 km', time: '48 min ago', severity: 'critical',
    },
    {
      id: 'a3', title: 'Booking BO19559 awaiting allocation',
      detail: 'Seven Apple Trees Uganda Ltd — Port to Kampala', time: '2 hours ago', severity: 'warning',
    },
    {
      id: 'a4', title: 'Driver P. Njoroge signed in',
      detail: 'Depot 4, Mombasa Road', time: '3 hours ago', severity: 'info',
    },
    {
      id: 'a5', title: 'Trip KCP 869M/2018/22 delivered',
      detail: 'Kampala — delivery confirmation received', time: '5 hours ago', severity: 'success',
    },
  ],
};

const MOCK_LOG_MASTER: readonly LogMasterRow[] = [
  { userId: 'E0001', userName: 'ADMINISTRATOR', ipAddress: '127.0.0.1', logIn: '19-08-2026 02:37PM', action: 'LOGIN', isActive: 'Y' },
  { userId: 'E0114', userName: 'J. MWANGI', ipAddress: '10.14.2.51', logIn: '19-08-2026 01:12PM', action: 'LOGIN', isActive: 'Y' },
  { userId: 'E0087', userName: 'S. OTIENO', ipAddress: '10.14.2.63', logIn: '19-08-2026 11:48AM', action: 'LOGOUT', isActive: 'N' },
];

const MOCK_AVAILABLE_TRUCKS: readonly AvailableTruckRow[] = [
  { truckNo: 'KCJ 165A', fromLocation: 'MOMBASA', toLocation: 'KAMPALA', tripNo: 'KCJ 165A/2018/16', tripId: 'T-16', tripStartDate: '17/08/2026', eta: '20/08/2026', driverName: 'J. Mwangi' },
  { truckNo: 'KCP 869M', fromLocation: 'KAMPALA', toLocation: 'MOMBASA', tripNo: 'KCP 869M/2018/22', tripId: 'T-22', tripStartDate: '16/08/2026', eta: '20/08/2026', driverName: 'S. Otieno' },
];

const MOCK_PENDING_INVOICES: readonly PendingInvoiceRow[] = [
  { bookingNo: 'BO01077', bookingDate: '04/06/2026', customername: 'PIL', lolName: 'KAMPALA', lodName: 'MOMBASA', conType: '[M40,1]', tripNo: 'KCN 934Z/2018/29', tripPlanDate: '04/06/2026', tripDate: '04/06/2026', deliveryPlanDate: '06/06/2026', deliveryDate: '06/06/2026' },
  { bookingNo: 'BO01135', bookingDate: '12/06/2026', customername: 'GULF BADR GROUP (KENYA) LTD', lolName: 'KAMPALA', lodName: 'MOMBASA', conType: '[M40,1]', tripNo: 'KCJ 166A/2018/28', tripPlanDate: '12/06/2026', tripDate: '12/06/2026', deliveryPlanDate: '17/06/2026', deliveryDate: '17/06/2026' },
];

const MOCK_UNALLOCATED: readonly UnallocatedBookingRow[] = [
  { bookingId: 'B19559', bookingNo: 'BO19559', bookingDate: '12/03/2026', customername: 'SEVEN APPLE TREES UGANDA LTD', lolName: 'PORT', lodName: 'KAMPALA', conType: '[D40,1]' },
  { bookingId: 'B19461', bookingNo: 'BO19461', bookingDate: '10/03/2026', customername: 'SEVEN APPLE TREES UGANDA LTD', lolName: 'PORT', lodName: 'KAMPALA', conType: '[D40,1] [D20,4]' },
  { bookingId: 'B12772', bookingNo: 'BO12772', bookingDate: '18/03/2026', customername: 'DAMCO LOGISTICS UGANDA LTD', lolName: 'KAMPALA', lodName: 'MOMBASA', conType: '[D20,3]' },
];

const MOCK_ONGOING_TRIPS: readonly OngoingTripRow[] = [
  { date: '19/08/2026 09:52', trip: 'KCJ 165A/2018/16', fromLocation: 'MOMBASA', toLocation: 'KAMPALA', status: 'Crossed Border/Gate-Out' },
  { date: '19/08/2026 09:51', trip: 'KCJ 165A/2018/16', fromLocation: 'MOMBASA', toLocation: 'KAMPALA', status: 'Arrived at the Border' },
  { date: '19/08/2026 08:14', trip: 'KCP 869M/2018/22', fromLocation: 'KAMPALA', toLocation: 'MOMBASA', status: 'Load Confirmation/Gate-Out' },
];

const MOCK_UTILISATION: UtilisationSummary = {
  trucks: ['KCJ 156K', 'KCJ 164A', 'KCJ 165A', 'KCJ 195K', 'KCJ 198K', 'KCJ 199K', 'KCJ 214K', 'KCP 850M', 'KCP 869M'],
  days: {
    'KCJ 156K': { OW: 3, WC: 1 },
    'KCJ 164A': { OW: 2, WD: 1, SM: 1 },
    'KCJ 165A': { OW: 4, WC: 1, TP: 1 },
    'KCJ 195K': { OW: 2, OB: 1 },
    'KCJ 198K': { SM: 3 },
    'KCJ 199K': { OW: 3, WD: 2 },
    'KCJ 214K': { OW: 3, WC: 2, OB: 1 },
    'KCP 850M': { WC: 2 },
    'KCP 869M': { OW: 4, TP: 2 },
  },
};

const MOCK_DRIVERS: readonly { id: string; text: string }[] = [
  { id: 'D-114', text: 'J. Mwangi' },
  { id: 'D-087', text: 'S. Otieno' },
  { id: 'D-052', text: 'A. Wanjiru' },
  { id: 'D-231', text: 'D. Kamau' },
  { id: 'D-190', text: 'P. Njoroge' },
];
