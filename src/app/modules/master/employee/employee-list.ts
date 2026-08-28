import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';

import { ApiFailure } from '../../../core/http/api.models';
import { NotificationService } from '../../../core/notification/notification.service';
import { Panel } from '../../../shared/ui/panel/panel';
import { EmployeeListRow } from './employee.models';
import { EmployeeService } from './employee.service';

type StatusFilter = 'Y' | 'N' | '';

/**
 * Employee Master — list screen.
 *
 * <p>Deliberately not built on the shared {@link DataTable}: that component loads its full row
 * set once and paginates it in the browser, which is exactly the pattern the backend for this
 * screen was written to avoid — see the optimization notes in {@code EmployeeQueryUtil} and
 * {@code EmployeeServiceImpl}. Each page turn here is a real request for that page, not a slice
 * of an already-downloaded set.
 *
 * <p>The status filter replaces legacy's three separate list endpoints (Active/Inactive/All) —
 * two of which queried tables this schema does not have — with one filter against the query that
 * actually works.
 */
@Component({
  selector: 'app-employee-list',
  imports: [Panel, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <header class="head">
      <div>
        <h1 class="head__title">Employee Master</h1>
        <p class="head__sub">
          {{ totalElements() }} employee{{ totalElements() === 1 ? '' : 's' }}
          @if (statusFilter()) {
            &middot; {{ statusFilter() === 'Y' ? 'Active' : 'Inactive' }} only
          }
        </p>
      </div>

      <a class="btn btn--primary" routerLink="/master/employee/new">
        <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor"
             stroke-width="2.5" stroke-linecap="round" aria-hidden="true">
          <path d="M12 5v14M5 12h14"/>
        </svg>
        Add Employee
      </a>
    </header>

    <trms-panel title="Employees" [loading]="loading()" (refresh)="reload()">
      <div class="tools">
        <div class="filter" role="tablist" aria-label="Filter by status">
          <button type="button" role="tab" [class.on]="statusFilter() === 'Y'"
                  [attr.aria-selected]="statusFilter() === 'Y'" (click)="setStatus('Y')">Active</button>
          <button type="button" role="tab" [class.on]="statusFilter() === 'N'"
                  [attr.aria-selected]="statusFilter() === 'N'" (click)="setStatus('N')">Inactive</button>
          <button type="button" role="tab" [class.on]="statusFilter() === ''"
                  [attr.aria-selected]="statusFilter() === ''" (click)="setStatus('')">All</button>
        </div>
      </div>

      <div class="tw">
        <table>
          <thead>
            <tr>
              <th>Emp ID</th>
              <th>Name</th>
              <th>Designation</th>
              <th>Department</th>
              <th>Branch</th>
              <th>Grade</th>
              <th>Joined</th>
              <th>Status</th>
              <th class="actions-head">Action</th>
            </tr>
          </thead>
          <tbody>
            @for (row of rows(); track row.empId) {
              <tr>
                <td class="mono">{{ row.empId }}</td>
                <td>{{ fullName(row) }}</td>
                <td>{{ row.designationName ?? row.designationCode }}</td>
                <td>{{ row.deptName ?? row.deptCode }}</td>
                <td>{{ row.branchName ?? '—' }}</td>
                <td>{{ row.gradeName ?? '—' }}</td>
                <td>{{ row.dateOfJoin ?? '—' }}</td>
                <td>
                  <span class="pill" [class.pill--off]="row.status === 'N'">
                    {{ row.status === 'Y' ? 'Active' : 'Inactive' }}
                  </span>
                </td>
                <td class="actions-cell">
                  <button type="button" class="act" (click)="edit(row)">Edit</button>
                </td>
              </tr>
            } @empty {
              <tr><td class="empty" colspan="9">No employees match this filter.</td></tr>
            }
          </tbody>
        </table>
      </div>

      <div class="foot">
        <label class="size">
          <span class="sr-only">Rows per page</span>
          <select [value]="pageSize()" (change)="changePageSize($event)">
            @for (size of pageSizes; track size) { <option [value]="size">{{ size }}</option> }
          </select>
        </label>

        <nav class="pager" aria-label="Pagination">
          <button type="button" [disabled]="page() === 0" (click)="goTo(0)" aria-label="First page">&#8676;</button>
          <button type="button" [disabled]="page() === 0" (click)="goTo(page() - 1)" aria-label="Previous page">&#8592;</button>
          <span class="pager__current" aria-current="page">{{ page() + 1 }}</span>
          <button type="button" [disabled]="page() + 1 >= totalPages()" (click)="goTo(page() + 1)" aria-label="Next page">&#8594;</button>
          <button type="button" [disabled]="page() + 1 >= totalPages()" (click)="goTo(totalPages() - 1)" aria-label="Last page">&#8677;</button>
        </nav>

        <p class="count">Page {{ page() + 1 }} of {{ Math.max(totalPages(), 1) }}</p>
      </div>
    </trms-panel>
  `,
  styles: `
    :host { display: block; }

    .head {
      display: flex;
      align-items: flex-end;
      justify-content: space-between;
      gap: 1rem;
      flex-wrap: wrap;
      margin-bottom: 1.1rem;
    }

    .head__title {
      margin: 0;
      font-size: 1.35rem;
      font-weight: 700;
      letter-spacing: -0.02em;
      color: var(--trms-fg);
    }

    .head__sub { margin: 0.2rem 0 0; font-size: 0.8rem; color: var(--trms-muted); }

    .tools { margin-bottom: 0.9rem; }

    .filter {
      display: inline-flex;
      border: 1px solid var(--trms-border);
      border-radius: var(--trms-radius);
      overflow: hidden;
    }

    .filter button {
      padding: 0.4rem 0.9rem;
      border: none;
      border-right: 1px solid var(--trms-border);
      background: var(--trms-surface);
      color: var(--trms-muted);
      font: inherit;
      font-size: 0.82rem;
      cursor: pointer;
    }

    .filter button:last-child { border-right: none; }
    .filter button:hover { background: var(--trms-surface-hover); }
    .filter button.on { background: var(--trms-accent); color: #fff; font-weight: 600; }

    /* --------------------------------------------------------------- table */
    .tw { overflow-x: auto; border: 1px solid var(--trms-border); border-radius: var(--trms-radius); background: var(--trms-surface); }
    table { border-collapse: collapse; width: 100%; font-size: 0.82rem; }

    th, td { padding: 0.6rem 0.8rem; border-bottom: 1px solid var(--trms-border); white-space: nowrap; text-align: left; }

    thead th {
      font-weight: 600;
      color: var(--trms-muted);
      font-size: 0.72rem;
      letter-spacing: 0.03em;
      text-transform: uppercase;
      background: var(--trms-surface-sunk);
    }

    .actions-head { text-align: center; }
    tbody tr:hover { background: var(--trms-surface-hover); }
    tbody tr:last-child td { border-bottom: none; }
    .mono { font-variant-numeric: tabular-nums; }

    .empty { text-align: center; padding: 2rem 0.75rem; color: var(--trms-muted); font-style: italic; white-space: normal; }

    .pill {
      display: inline-block;
      padding: 0.12rem 0.55rem;
      border-radius: 999px;
      font-size: 0.72rem;
      font-weight: 600;
      background: var(--trms-accent-soft);
      color: var(--trms-accent);
    }
    .pill--off { background: var(--trms-surface-sunk); color: var(--trms-muted); }

    .actions-cell { text-align: center; }
    .act {
      padding: 0.34rem 0.9rem;
      border: 1px solid var(--trms-accent);
      border-radius: var(--trms-radius);
      background: var(--trms-accent);
      color: #fff;
      font: inherit;
      font-size: 0.78rem;
      font-weight: 600;
      cursor: pointer;
    }
    .act:hover { background: var(--trms-accent-hover); border-color: var(--trms-accent-hover); }

    /* -------------------------------------------------------------- footer */
    .foot { display: flex; align-items: center; gap: 1rem; flex-wrap: wrap; padding: 0.7rem 0.25rem 0.1rem; }
    .size select { padding: 0.3rem 0.5rem; font-size: 0.78rem; }

    .pager { display: flex; align-items: center; gap: 0.3rem; margin: 0 auto; }
    .pager button {
      min-width: 2rem;
      padding: 0.28rem 0.55rem;
      border: 1px solid var(--trms-border);
      border-radius: var(--trms-radius);
      background: var(--trms-surface);
      color: var(--trms-muted);
      font: inherit;
      font-size: 0.85rem;
      cursor: pointer;
    }
    .pager button:hover:not(:disabled) { background: var(--trms-surface-hover); color: var(--trms-fg); }
    .pager button:disabled { opacity: 0.35; cursor: not-allowed; }

    .pager__current {
      min-width: 2.2rem;
      padding: 0.28rem 0.55rem;
      border-radius: var(--trms-radius);
      background: var(--trms-accent);
      color: #fff;
      text-align: center;
      font-size: 0.8rem;
      font-weight: 600;
      font-variant-numeric: tabular-nums;
    }

    .count { margin: 0; font-size: 0.76rem; color: var(--trms-muted); }

    .sr-only {
      position: absolute; width: 1px; height: 1px; padding: 0; margin: -1px;
      overflow: hidden; clip: rect(0, 0, 0, 0); white-space: nowrap; border: 0;
    }

    .btn svg { flex: 0 0 auto; }
  `,
})
export class EmployeeList {
  private readonly employeeService = inject(EmployeeService);
  private readonly notifications = inject(NotificationService);
  private readonly router = inject(Router);

  protected readonly Math = Math;
  protected readonly pageSizes = [10, 20, 50, 100] as const;

  protected readonly rows = signal<readonly EmployeeListRow[]>([]);
  protected readonly loading = signal(false);
  protected readonly page = signal(0);
  protected readonly pageSize = signal(20);
  protected readonly totalElements = signal(0);
  protected readonly totalPages = signal(1);
  protected readonly statusFilter = signal<StatusFilter>('Y');

  constructor() {
    this.reload();
  }

  protected fullName(row: EmployeeListRow): string {
    return [row.firstName, row.middleName, row.surname].filter((part) => part?.trim()).join(' ');
  }

  protected setStatus(status: StatusFilter): void {
    if (this.statusFilter() === status) {
      return;
    }
    this.statusFilter.set(status);
    this.page.set(0);
    this.reload();
  }

  protected goTo(page: number): void {
    this.page.set(Math.min(Math.max(0, page), Math.max(this.totalPages() - 1, 0)));
    this.reload();
  }

  protected changePageSize(event: Event): void {
    this.pageSize.set(Number((event.target as HTMLSelectElement).value));
    this.page.set(0);
    this.reload();
  }

  protected reload(): void {
    this.loading.set(true);
    const status = this.statusFilter() || undefined;
    this.employeeService.list(status, this.page(), this.pageSize()).subscribe({
      next: ({ rows, totalElements, totalPages }) => {
        this.loading.set(false);
        this.rows.set(rows);
        this.totalElements.set(totalElements);
        this.totalPages.set(totalPages);
      },
      error: (error: unknown) => {
        this.loading.set(false);
        this.notifications.error(
          error instanceof ApiFailure ? error.message : 'Employees could not be loaded.',
        );
      },
    });
  }

  protected edit(row: EmployeeListRow): void {
    void this.router.navigate(['/master/employee', row.empId, 'edit']);
  }
}
