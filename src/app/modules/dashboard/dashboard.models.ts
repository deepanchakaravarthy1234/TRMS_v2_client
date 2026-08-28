/**
 * Row shapes for each dashboard panel.
 *
 * <p>Field names are taken from the legacy AngularJS bindings in `dashboard.jsp` /
 * `dashboardCtrl`, so they line up with what the legacy endpoints actually returned rather than
 * with what the column headings suggest. Several diverge from the visible label — `customername`
 * (lowercase n), `lolName` / `lodName` for the two locations, `conType` for the container list.
 */

/** "LOG Master" — legacy `loginList`, bound as `list.userId`, `list.userName`, … */
export interface LogMasterRow {
  readonly userId: string;
  readonly userName: string;
  readonly ipAddress: string;
  readonly logIn: string;
  readonly action: string;
  readonly isActive: string;
}

/** "Trucks available in next 48 hours" — legacy `getTrucksAvailableForBookings`. */
export interface AvailableTruckRow {
  readonly truckNo: string;
  readonly fromLocation: string;
  readonly toLocation: string;
  readonly tripNo: string;
  /** Legacy made the trip number a link into `app.operation.trip.viewByUser`. */
  readonly tripId: string;
  readonly tripStartDate: string;
  readonly eta: string;
  readonly driverName: string;
}

/** "Pending to be Invoiced" — legacy `deliveryconfirmedList`. */
export interface PendingInvoiceRow {
  readonly bookingNo: string;
  readonly bookingDate: string;
  readonly customername: string;
  readonly lolName: string;
  readonly lodName: string;
  readonly conType: string;
  readonly tripNo: string;
  readonly tripPlanDate: string;
  readonly tripDate: string;
  readonly deliveryPlanDate: string;
  readonly deliveryDate: string;
}

/** "Booking Without Trip Allocation" — legacy `bookingwithoutAllocation`. */
export interface UnallocatedBookingRow {
  readonly bookingId: string;
  readonly bookingNo: string;
  readonly bookingDate: string;
  readonly customername: string;
  readonly lolName: string;
  readonly lodName: string;
  readonly conType: string;
}

/** The trailing "Assign" button column. Legacy routed to `/booking/edit?bookingId=…`. */
export const UNALLOCATED_ACTION = { header: 'Action', label: 'Assign' } as const;

/** "Ongoing Trip With Current Status" — legacy `tripList`. Note the field is `trip`, not `tripNo`. */
export interface OngoingTripRow {
  readonly date: string;
  readonly trip: string;
  readonly fromLocation: string;
  readonly toLocation: string;
  readonly status: string;
}

/**
 * The six utilisation status codes, in the order legacy pushed them onto `statusList`.
 *
 * <p>Colours are the exact values from the legacy stylesheet's `.WC` / `.OB` / … rules (which are
 * Highcharts' default series palette, since the chart and the table were coloured to match).
 */
export const UTILISATION_STATUSES = [
  { code: 'WC', label: 'Waiting for Cargo', color: '#7cb5ec' },
  { code: 'OB', label: 'On Border', color: '#f7a35c' },
  { code: 'WD', label: 'Waiting for Delivery', color: '#90ed7d' },
  { code: 'OW', label: 'On the Way', color: '#434348' },
  { code: 'TP', label: 'Trip', color: '#8085e9' },
  { code: 'SM', label: 'Schedule / Maintenance', color: '#f15c80' },
] as const;

export type UtilisationStatusCode = (typeof UTILISATION_STATUSES)[number]['code'];

/**
 * "Truck Utilization Summary (In Days)".
 *
 * <p>`days[truckNo][statusCode]`. Absent entries render as "-", matching legacy, which explicitly
 * rewrote nulls to `'-'` before display. Absent and zero are therefore different: never in that
 * state, versus recorded as zero days.
 */
export interface UtilisationSummary {
  readonly trucks: readonly string[];
  readonly days: Readonly<Record<string, Partial<Record<UtilisationStatusCode, number>>>>;
}

/**
 * Which panels the signed-in user may see.
 *
 * <p>Legacy drove this from `GET {tenant}/app/dashboard/list`, whose response carried
 * `adminDept` / `accountDept` / `operationDept` flags, plus a separate
 * `POST {tenant}/app/dashboard/isDriverUser` returning `driverObj` as `[isDriver, driverId]`.
 *
 * <p>An admin saw everything: legacy set all three department flags true when `adminDept` came
 * back true.
 */
export interface DashboardRoles {
  readonly adminDept: boolean;
  readonly accountDept: boolean;
  readonly operationDept: boolean;
  readonly isDriver: boolean;
  readonly driverId: string | null;
}
