import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';

import { ApiFailure } from '../../../core/http/api.models';
import { NotificationService } from '../../../core/notification/notification.service';
import { Panel } from '../../../shared/ui/panel/panel';
import { AttendanceRow, CompanyOption, MONTHS, recentYears } from './attendance.models';
import { AttendanceService } from './attendance.service';

/**
 * Attendance Report — a monthly, per-company grid of employee attendance (Present / Leave / Trip),
 * computed from raw biometric punch logs.
 *
 * <p>Legacy's own on-screen grid was dead code: the DAO method backing it returned {@code null},
 * and the field name the AngularJS controller read didn't match what the backend actually sent.
 * Only Excel export ever worked. This is a genuine, working implementation of what the legacy
 * screen's year/month filters and grid placeholder always intended — not a reproduction of the bug.
 *
 * <p>One important, disclosed data-gap: presence is resolved through
 * {@code emp_user_id_mapping} (biometric device user id ↔ employee code), exactly as legacy's
 * own query does — confirmed necessary, since the punch log's own ids don't match employee
 * codes directly. That mapping table has zero rows in this database today, so every employee will
 * show as Leave or Trip, never Present, until it is populated. That is a missing-data situation,
 * not a bug in this screen.
 */
@Component({
  selector: 'app-attendance-report',
  imports: [FormsModule, Panel],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <header class="head">
      <div>
        <h1 class="head__title">Attendance Report</h1>
        <p class="head__sub">Monthly employee attendance, by company</p>
      </div>
    </header>

    <trms-panel title="Filters">
      <div class="filters">
        <div class="row">
          <label for="company">Company<span class="req">*</span></label>
          <select id="company" [(ngModel)]="companyCode" [attr.aria-invalid]="invalid() && !companyCode()">
            <option value="">--Select--</option>
            @for (option of companies(); track option.code) {
              <option [value]="option.code">{{ option.name }}</option>
            }
          </select>
        </div>

        <div class="row">
          <label for="year">Year<span class="req">*</span></label>
          <select id="year" [(ngModel)]="year">
            @for (y of years; track y) {
              <option [value]="y">{{ y }}</option>
            }
          </select>
        </div>

        <div class="row">
          <label for="month">Month<span class="req">*</span></label>
          <select id="month" [(ngModel)]="month">
            @for (m of months; track m.value) {
              <option [value]="m.value">{{ m.label }}</option>
            }
          </select>
        </div>

        <div class="actions">
          <button type="button" class="btn btn--primary" [disabled]="loading()" (click)="viewReport()">
            {{ loading() ? 'Loading…' : 'View Report' }}
          </button>
          <button type="button" class="btn" [disabled]="exporting() || rows().length === 0"
                  (click)="exportExcel()">
            {{ exporting() ? 'Exporting…' : 'Export Excel' }}
          </button>
        </div>
      </div>
    </trms-panel>

    <trms-panel title="Report" [style.marginTop.rem]="1">
      @if (rows().length === 0) {
        <p class="empty">
          {{ hasSearched() ? 'No employees found for this company.' : 'Choose a company, year and month, then View Report.' }}
        </p>
      } @else {
        <p class="gap-note" role="note">
          Cells read <b>P</b> (present), <b>LV</b> (leave) or <b>TRIP</b> (driver, no punch) — blank
          is Sunday. Every employee will show Leave/Trip until the device-to-employee mapping this
          report depends on has real data.
        </p>
        <div class="tw">
          <table>
            <thead>
              <tr>
                <th>Employee ID</th>
                <th>Name</th>
                <th>Designation</th>
                @for (day of dayNumbers(); track day) {
                  <th [class.sunday]="isSunday(day)">{{ day }}</th>
                }
              </tr>
            </thead>
            <tbody>
              @for (row of rows(); track row.empId) {
                <tr>
                  <td class="mono">{{ row.empId }}</td>
                  <td>{{ row.empName }}</td>
                  <td>{{ row.designationName }}</td>
                  @for (day of row.days; track day.date) {
                    <td class="status" [class]="'status--' + day.status.toLowerCase()">
                      {{ day.status === 'NONE' ? '' : day.status }}
                    </td>
                  }
                </tr>
              }
            </tbody>
          </table>
        </div>
      }
    </trms-panel>
  `,
  styles: `
    :host { display: block; }

    .head { margin-bottom: 1.1rem; }
    .head__title { margin: 0; font-size: 1.35rem; font-weight: 700; letter-spacing: -0.02em; color: var(--trms-fg); }
    .head__sub { margin: 0.2rem 0 0; font-size: 0.8rem; color: var(--trms-muted); }

    .filters {
      display: flex;
      align-items: flex-end;
      gap: 1.25rem;
      flex-wrap: wrap;
    }

    .row { display: flex; flex-direction: column; gap: 0.35rem; min-width: 12rem; }
    .row label { font-size: 0.87rem; color: var(--trms-muted); }
    .req { color: var(--trms-danger); margin-left: 2px; }
    .row select { padding: 0.42rem 0.55rem; font-size: 0.88rem; cursor: pointer; }
    .row select[aria-invalid='true'] { border-color: var(--trms-danger); }

    .actions { display: flex; gap: 0.6rem; }

    .empty { margin: 0; padding: 2rem 0.75rem; text-align: center; color: var(--trms-muted); font-style: italic; }

    .gap-note {
      margin: 0 0 0.9rem;
      padding: 0.65rem 0.95rem;
      border: 1px solid var(--trms-border);
      border-left: 3px solid var(--trms-accent);
      border-radius: var(--trms-radius);
      background: var(--trms-accent-soft);
      color: var(--trms-fg);
      font-size: 0.82rem;
      line-height: 1.5;
    }

    .tw { overflow-x: auto; border: 1px solid var(--trms-border); border-radius: var(--trms-radius); background: var(--trms-surface); max-height: 65vh; }
    table { border-collapse: collapse; font-size: 0.8rem; }
    th, td { padding: 0.45rem 0.6rem; border-bottom: 1px solid var(--trms-border); border-right: 1px solid var(--trms-border); white-space: nowrap; text-align: center; }
    thead th {
      position: sticky; top: 0; z-index: 1;
      font-weight: 600; color: var(--trms-muted); font-size: 0.72rem; letter-spacing: 0.03em;
      text-transform: uppercase; background: var(--trms-surface-sunk);
    }
    th.sunday { color: var(--trms-danger); }
    tbody tr:hover { background: var(--trms-surface-hover); }
    .mono { font-variant-numeric: tabular-nums; text-align: left; }
    /* Only the first column (Employee ID) is sticky — Name/Designation have no fixed width to
       anchor a second or third sticky offset against, so pinning them would drift out of
       alignment with the header depending on actual content width. */
    td:first-child, th:first-child {
      position: sticky; left: 0; z-index: 1; background: var(--trms-surface); text-align: left;
    }
    th:first-child { z-index: 2; background: var(--trms-surface-sunk); }
    td:nth-child(2), td:nth-child(3), th:nth-child(2), th:nth-child(3) { text-align: left; }

    .status--p { color: var(--trms-fg); font-weight: 600; }
    .status--lv { color: var(--trms-muted); }
    .status--trip { color: var(--trms-accent); font-weight: 600; }
    .status--none { background: var(--trms-surface-sunk); }
  `,
})
export class AttendanceReport {
  private readonly attendanceService = inject(AttendanceService);
  private readonly notifications = inject(NotificationService);

  protected readonly companies = signal<readonly CompanyOption[]>([]);
  protected readonly rows = signal<readonly AttendanceRow[]>([]);
  protected readonly loading = signal(false);
  protected readonly exporting = signal(false);
  protected readonly hasSearched = signal(false);
  protected readonly invalid = signal(false);

  protected readonly companyCode = signal('');
  protected readonly years = recentYears();
  protected readonly year = signal(this.years[0]);
  protected readonly months = MONTHS;
  protected readonly month = signal(new Date().getMonth() + 1);

  protected readonly dayNumbers = computed(() => {
    const first = this.rows()[0];
    return first ? first.days.map((d) => new Date(d.date).getDate()) : [];
  });

  constructor() {
    this.attendanceService.companies().subscribe({
      next: (options) => this.companies.set(options),
      error: (error: unknown) =>
        this.notifications.error(
          error instanceof ApiFailure ? error.message : 'Companies could not be loaded.',
        ),
    });
  }

  protected isSunday(dayOfMonth: number): boolean {
    const first = this.rows()[0];
    const match = first?.days.find((d) => new Date(d.date).getDate() === dayOfMonth);
    return match?.status === 'NONE';
  }

  protected viewReport(): void {
    if (!this.companyCode()) {
      this.invalid.set(true);
      this.notifications.error('Select a company first.');
      return;
    }
    this.invalid.set(false);
    this.loading.set(true);
    this.hasSearched.set(true);
    this.attendanceService.report(this.companyCode(), this.year(), this.month()).subscribe({
      next: (rows) => {
        this.loading.set(false);
        this.rows.set(rows);
      },
      error: (error: unknown) => {
        this.loading.set(false);
        this.rows.set([]);
        this.notifications.error(
          error instanceof ApiFailure ? error.message : 'The report could not be loaded.',
        );
      },
    });
  }

  protected exportExcel(): void {
    if (!this.companyCode()) {
      return;
    }
    this.exporting.set(true);
    this.attendanceService.exportReport(this.companyCode(), this.year(), this.month()).subscribe({
      next: (blob) => {
        this.exporting.set(false);
        const url = URL.createObjectURL(blob);
        const anchor = document.createElement('a');
        anchor.href = url;
        anchor.download = `AttendanceReport_${this.companyCode()}_${this.year()}_${this.month()}.xlsx`;
        anchor.click();
        URL.revokeObjectURL(url);
      },
      error: (error: unknown) => {
        this.exporting.set(false);
        this.notifications.error(
          error instanceof ApiFailure ? error.message : 'The export could not be generated.',
        );
      },
    });
  }
}
