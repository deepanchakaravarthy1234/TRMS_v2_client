import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';

import { AuthService } from '../../core/auth/auth.service';
import { NotificationService } from '../../core/notification/notification.service';
import { ColumnDef, DataTable } from '../../shared/ui/data-table/data-table';
import { Panel } from '../../shared/ui/panel/panel';
import { DashboardService, USING_MOCK_DATA } from './dashboard.service';
import { DashboardMetrics } from './dashboard.metrics';
import {
  AvailableTruckRow,
  DashboardRoles,
  LogMasterRow,
  OngoingTripRow,
  PendingInvoiceRow,
  UNALLOCATED_ACTION,
  UnallocatedBookingRow,
  UTILISATION_STATUSES,
  UtilisationStatusCode,
  UtilisationSummary,
} from './dashboard.models';
import { ActivityFeed } from './widgets/activity-feed';
import { AreaChart } from './widgets/area-chart';
import { BarChart } from './widgets/bar-chart';
import { DonutChart } from './widgets/donut-chart';
import { KpiCard } from './widgets/kpi-card';
import { UtilisationBars } from './widgets/utilisation-bars';

/** Legacy rewrote null day-counts to "-" before rendering; the pivot does the same. */
const NO_VALUE = '-';

/**
 * TRMS Dashboard.
 *
 * <p>Two layers, deliberately: a new analytics layer (KPIs, charts, activity) on top, and the
 * legacy operational panels — ported column-for-column from `dashboard.jsp` — underneath. The
 * legacy panels keep their role gating, their sorting and paging, and their exact field bindings,
 * so nothing an operator relies on today is lost to the redesign.
 *
 * <p>Data comes from {@link DashboardService}. It is currently mock — see {@link USING_MOCK_DATA}
 * and that service's header for which endpoint each piece is waiting on.
 */
@Component({
  selector: 'app-dashboard',
  imports: [
    ReactiveFormsModule,
    Panel,
    DataTable,
    KpiCard,
    AreaChart,
    BarChart,
    DonutChart,
    UtilisationBars,
    ActivityFeed,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './dashboard.html',
  styleUrl: './dashboard.scss',
})
export class Dashboard {
  private readonly dashboardService = inject(DashboardService);
  private readonly notifications = inject(NotificationService);
  private readonly formBuilder = inject(FormBuilder);
  private readonly auth = inject(AuthService);

  protected readonly statuses = UTILISATION_STATUSES;
  protected readonly unallocatedAction = UNALLOCATED_ACTION;
  protected readonly usingMockData = USING_MOCK_DATA;

  protected readonly user = this.auth.user;

  /** "Good morning" / "Good afternoon" / "Good evening", by local time. */
  protected readonly greeting = computed(() => {
    const hour = new Date().getHours();
    if (hour < 12) return 'Good morning';
    if (hour < 18) return 'Good afternoon';
    return 'Good evening';
  });

  protected readonly today = new Date().toLocaleDateString(undefined, {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });

  // ------------------------------------------------------------------- state

  protected readonly metrics = signal<DashboardMetrics | null>(null);

  protected readonly roles = signal<DashboardRoles>({
    adminDept: false,
    accountDept: false,
    operationDept: false,
    isDriver: false,
    driverId: null,
  });

  protected readonly logMaster = signal<readonly LogMasterRow[]>([]);
  protected readonly availableTrucks = signal<readonly AvailableTruckRow[]>([]);
  protected readonly pendingInvoices = signal<readonly PendingInvoiceRow[]>([]);
  protected readonly unallocatedBookings = signal<readonly UnallocatedBookingRow[]>([]);
  protected readonly ongoingTrips = signal<readonly OngoingTripRow[]>([]);
  protected readonly utilisation = signal<UtilisationSummary>({ trucks: [], days: {} });
  protected readonly drivers = signal<readonly { id: string; text: string }[]>([]);

  /** Panel gates, mirroring the legacy `ng-if` on each panel. */
  protected readonly showAccountPanels = computed(() => this.roles().accountDept);
  protected readonly showOperationPanels = computed(() => this.roles().operationDept);
  protected readonly showDriverLookup = computed(() => !this.roles().isDriver);
  protected readonly showUtilisation = computed(
    () => this.roles().operationDept || this.roles().accountDept,
  );

  constructor() {
    this.dashboardService.roles().subscribe((roles) =>
      // Legacy: an admin saw every panel — `adminDept` implied both department flags.
      this.roles.set(
        roles.adminDept ? { ...roles, accountDept: true, operationDept: true } : roles,
      ),
    );

    this.dashboardService.metrics().subscribe((m) => this.metrics.set(m));
    this.reloadLists();
    this.reloadUtilisation();
    this.dashboardService.drivers().subscribe((list) => this.drivers.set(list));
  }

  // ------------------------------------------------------------------ columns

  protected readonly logMasterColumns: readonly ColumnDef<LogMasterRow>[] = [
    { key: 'userId', header: 'Employee Id', value: (r) => r.userId },
    { key: 'userName', header: 'Employee Name', value: (r) => r.userName },
    { key: 'ipAddress', header: 'IP Address', value: (r) => r.ipAddress },
    { key: 'logIn', header: 'log In/Out', value: (r) => r.logIn },
    { key: 'action', header: 'Action', value: (r) => r.action },
    { key: 'isActive', header: 'isActive', value: (r) => r.isActive },
  ];

  protected readonly availableTruckColumns: readonly ColumnDef<AvailableTruckRow>[] = [
    { key: 'truckNo', header: 'Truck No', value: (r) => r.truckNo },
    { key: 'fromLocation', header: 'From Location', value: (r) => r.fromLocation },
    { key: 'toLocation', header: 'To Location', value: (r) => r.toLocation },
    { key: 'tripNo', header: 'Trip No', value: (r) => r.tripNo },
    { key: 'tripStartDate', header: 'Trip Start Date', value: (r) => r.tripStartDate },
    { key: 'eta', header: 'ETA', value: (r) => r.eta },
    { key: 'driverName', header: 'Driver Name', value: (r) => r.driverName },
  ];

  protected readonly pendingInvoiceColumns: readonly ColumnDef<PendingInvoiceRow>[] = [
    { key: 'bookingNo', header: 'Booking No', value: (r) => r.bookingNo },
    { key: 'bookingDate', header: 'Booking Date', value: (r) => r.bookingDate },
    { key: 'customername', header: 'Customer', value: (r) => r.customername },
    { key: 'lolName', header: 'From Location', value: (r) => r.lolName },
    { key: 'lodName', header: 'To Location', value: (r) => r.lodName },
    { key: 'conType', header: 'Containers', value: (r) => r.conType },
    { key: 'tripNo', header: 'Trip No', value: (r) => r.tripNo },
    { key: 'tripPlanDate', header: 'Trip Date - Planned', value: (r) => r.tripPlanDate },
    { key: 'tripDate', header: 'Trip Date - Actual', value: (r) => r.tripDate },
    { key: 'deliveryPlanDate', header: 'Delivery Date - Planned', value: (r) => r.deliveryPlanDate },
    // Legacy bound `deliveryPlanDate` here too — a copy-paste slip that made Actual duplicate
    // Planned. Corrected to the field the heading names.
    { key: 'deliveryDate', header: 'Delivery Date - Actual', value: (r) => r.deliveryDate },
  ];

  protected readonly unallocatedColumns: readonly ColumnDef<UnallocatedBookingRow>[] = [
    { key: 'bookingNo', header: 'Booking No', value: (r) => r.bookingNo },
    { key: 'bookingDate', header: 'Booking Date', value: (r) => r.bookingDate },
    { key: 'customername', header: 'Customer', value: (r) => r.customername },
    { key: 'lolName', header: 'From Location', value: (r) => r.lolName },
    { key: 'lodName', header: 'To Location', value: (r) => r.lodName },
    { key: 'conType', header: 'Containers', value: (r) => r.conType },
  ];

  protected readonly ongoingTripColumns: readonly ColumnDef<OngoingTripRow>[] = [
    { key: 'date', header: 'Date', value: (r) => r.date },
    { key: 'trip', header: 'Trip No', value: (r) => r.trip },
    { key: 'fromLocation', header: 'From Location', value: (r) => r.fromLocation },
    { key: 'toLocation', header: 'To Location', value: (r) => r.toLocation },
    { key: 'status', header: 'Status', value: (r) => r.status },
  ];

  // ------------------------------------------------------- utilisation pivot

  /** Per-truck column totals (legacy's `verticalGrandTotal`) and the overall total. */
  protected readonly utilisationTotals = computed(() => {
    const { trucks, days } = this.utilisation();
    const perTruck = new Map<string, number>();
    let grand = 0;

    for (const truck of trucks) {
      let total = 0;
      for (const status of this.statuses) {
        total += days[truck]?.[status.code] ?? 0;
      }
      perTruck.set(truck, total);
      grand += total;
    }

    return { perTruck, grand };
  });

  /**
   * Per-status row totals and percentages.
   *
   * <p><strong>The percentage divides by the number of trucks, not the grand total.</strong> That
   * is what legacy did — `Math.round((wcValues / truckCount) * 100)` — and the live dashboard
   * confirms it: an OW row totalling 2 days across 10 trucks shows 20%, where a share-of-total
   * would show 100%.
   *
   * <p>So the column is really "average days per truck, ×100" and the six values do not sum to
   * 100%. Preserved rather than corrected: it is the number the business reads today, and quietly
   * changing it during a migration would look like a regression. Worth raising separately.
   */
  protected readonly utilisationRowTotals = computed(() => {
    const { trucks, days } = this.utilisation();
    const truckCount = trucks.length;

    return this.statuses.map((status) => {
      const total = trucks.reduce((sum, truck) => sum + (days[truck]?.[status.code] ?? 0), 0);
      return {
        code: status.code,
        total,
        // Guard the divide: with no trucks loaded this is 0/0, which renders NaN%.
        percentage: truckCount === 0 ? 0 : Math.round((total / truckCount) * 100),
      };
    });
  });

  private readonly chartMax = computed(() =>
    Math.max(1, ...[...this.utilisationTotals().perTruck.values()]),
  );

  protected cell(truck: string, status: UtilisationStatusCode): string {
    const value = this.utilisation().days[truck]?.[status];
    return value === undefined ? NO_VALUE : String(value);
  }

  protected truckTotal(truck: string): number {
    return this.utilisationTotals().perTruck.get(truck) ?? 0;
  }

  /** One stacked column: a segment per status, sized against the tallest column. */
  protected stackFor(
    truck: string,
  ): readonly { code: string; color: string; height: string; value: number }[] {
    const days = this.utilisation().days[truck] ?? {};
    return this.statuses
      .map((status) => ({
        code: status.code,
        color: status.color,
        value: days[status.code] ?? 0,
      }))
      .filter((segment) => segment.value > 0)
      .map((segment) => ({
        ...segment,
        height: `${(segment.value / this.chartMax()) * 100}%`,
      }));
  }

  // ------------------------------------------------------------------- forms

  protected readonly driverForm = this.formBuilder.nonNullable.group({
    driver: ['', Validators.required],
  });

  /** Legacy offered the current year and the six before it. */
  protected readonly years = Array.from({ length: 7 }, (_, i) => new Date().getFullYear() - i);

  /** Legacy listed 1–53, covering ISO years that carry a 53rd week. */
  protected readonly weeks = Array.from({ length: 53 }, (_, i) => i + 1);

  protected readonly weeklyForm = this.formBuilder.nonNullable.group({
    year: ['', Validators.required],
    week: ['', Validators.required],
  });

  // ---------------------------------------------------------------- calendars

  protected readonly calendarMonth = signal(new Date());

  /** Weeks of the visible month as a 6×7 grid — the shape the legacy FullCalendar month view had. */
  protected readonly calendarWeeks = computed(() => {
    const month = this.calendarMonth();
    const first = new Date(month.getFullYear(), month.getMonth(), 1);

    // Back up to the Sunday on or before the 1st, so the first row is always a full week.
    const cursor = new Date(first);
    cursor.setDate(cursor.getDate() - cursor.getDay());

    const today = new Date().toDateString();

    return Array.from({ length: 6 }, () =>
      Array.from({ length: 7 }, () => {
        const day = new Date(cursor);
        cursor.setDate(cursor.getDate() + 1);
        return {
          date: day.getDate(),
          inMonth: day.getMonth() === month.getMonth(),
          isToday: day.toDateString() === today,
        };
      }),
    );
  });

  protected readonly calendarTitle = computed(() =>
    this.calendarMonth().toLocaleDateString(undefined, { month: 'long', year: 'numeric' }),
  );

  protected shiftMonth(delta: number): void {
    this.calendarMonth.update((current) => {
      const next = new Date(current);
      next.setMonth(next.getMonth() + delta);
      return next;
    });
  }

  protected goToToday(): void {
    this.calendarMonth.set(new Date());
  }

  // ----------------------------------------------------------------- actions

  protected reloadLists(): void {
    this.dashboardService.logMaster().subscribe((rows) => this.logMaster.set(rows));
    this.dashboardService.availableTrucks().subscribe((rows) => this.availableTrucks.set(rows));
    this.dashboardService.pendingInvoices().subscribe((rows) => this.pendingInvoices.set(rows));
    this.dashboardService
      .unallocatedBookings()
      .subscribe((rows) => this.unallocatedBookings.set(rows));
    this.dashboardService.ongoingTrips().subscribe((rows) => this.ongoingTrips.set(rows));
  }

  protected reloadUtilisation(): void {
    this.dashboardService.utilisationSummary().subscribe((s) => this.utilisation.set(s));
  }

  protected assignBooking(row: UnallocatedBookingRow): void {
    // Legacy navigated to `/booking/edit?bookingId=…`. That module has not been migrated, so say
    // so rather than leave a button that appears to work and silently does nothing.
    this.notifications.info(
      `Trip allocation for ${row.bookingNo} opens once the Operations module is migrated.`,
    );
  }

  protected exportWeekly(): void {
    if (this.weeklyForm.invalid) {
      this.weeklyForm.markAllAsTouched();
      return;
    }
    this.notifications.error('The weekly report endpoint has not been built on the backend yet.');
  }
}
