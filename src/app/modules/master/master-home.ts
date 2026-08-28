import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';

interface MasterItem {
  readonly label: string;
  /** Route when migrated; absent means the screen has not been ported yet. */
  readonly route?: string;
  readonly detail: string;
}

/**
 * Master module landing page.
 *
 * <p>The item list is the legacy `com.trms.tenant.master` package inventory (24 sub-packages), so
 * this page doubles as the module's migration checklist: each card either routes to a migrated
 * screen or says plainly that it is still on the legacy system.
 */
@Component({
  selector: 'app-master-home',
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <header class="head">
      <h1 class="head__title">Master</h1>
      <p class="head__sub">
        Reference data for the fleet — {{ migrated }} of {{ items.length }} screens migrated.
      </p>
    </header>

    <div class="cards">
      @for (item of items; track item.label) {
        @if (item.route) {
          <a class="card card--live" [routerLink]="item.route">
            <span class="card__label">{{ item.label }}</span>
            <span class="card__detail">{{ item.detail }}</span>
            <span class="card__badge card__badge--live">Migrated</span>
          </a>
        } @else {
          <div class="card card--pending" [attr.aria-disabled]="true">
            <span class="card__label">{{ item.label }}</span>
            <span class="card__detail">{{ item.detail }}</span>
            <span class="card__badge">On legacy system</span>
          </div>
        }
      }
    </div>
  `,
  styles: `
    :host { display: block; }

    .head { margin-bottom: 1.25rem; }

    .head__title {
      margin: 0;
      font-size: 1.35rem;
      font-weight: 700;
      letter-spacing: -0.02em;
      color: #0f172a;
    }

    .head__sub { margin: 0.2rem 0 0; font-size: 0.8rem; color: #64748b; }

    .cards {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(14rem, 1fr));
      gap: 0.9rem;
    }

    .card {
      display: flex;
      flex-direction: column;
      gap: 0.3rem;
      padding: 1.05rem 1.1rem;
      border-radius: 16px;
      background: rgba(255, 255, 255, 0.72);
      border: 1px solid rgba(255, 255, 255, 0.9);
      backdrop-filter: blur(20px) saturate(150%);
      -webkit-backdrop-filter: blur(20px) saturate(150%);
      box-shadow: 0 1px 2px rgba(15, 23, 42, 0.04), 0 10px 24px -12px rgba(15, 23, 42, 0.16);
      text-decoration: none;
      color: inherit;
    }

    .card--live {
      transition: transform 0.2s cubic-bezier(0.22, 1, 0.36, 1), box-shadow 0.2s ease;

      &:hover {
        transform: translateY(-3px);
        box-shadow: 0 1px 2px rgba(15, 23, 42, 0.05), 0 18px 34px -14px rgba(15, 23, 42, 0.24);
      }
    }

    .card--pending { opacity: 0.62; }

    .card__label { font-size: 0.92rem; font-weight: 650; color: #0f172a; }

    .card__detail { font-size: 0.74rem; color: #64748b; line-height: 1.4; }

    .card__badge {
      align-self: flex-start;
      margin-top: 0.45rem;
      padding: 0.16rem 0.6rem;
      border-radius: 999px;
      background: rgba(15, 23, 42, 0.06);
      color: #64748b;
      font-size: 0.66rem;
      font-weight: 650;
    }

    .card__badge--live { background: rgba(16, 185, 129, 0.14); color: #047857; }

    @media (prefers-reduced-motion: reduce) {
      .card--live { transition: none; }
      .card--live:hover { transform: none; }
    }
  `,
})
export class MasterHome {
  protected readonly items: readonly MasterItem[] = [
    { label: 'Truck Master', route: '/master/truck', detail: 'Fleet register — plates, specs, contracts' },
    { label: 'Trailer Master', route: '/master/trailer', detail: 'Trailer register and specifications' },
    { label: 'Tyre Master', route: '/master/tyre', detail: 'Tyre inventory and fitment' },
    {
      label: 'Truck–Driver Mapping',
      route: '/master/truck-driver',
      detail: 'Date-ranged driver assignments',
    },
    { label: 'Truck–Trailer Mapping', route: '/master/truck-trailer', detail: 'Trailer-to-truck pairing' },
    { label: 'Employee Master', route: '/master/employee', detail: 'Core employee profiles and organization' },
    { label: 'Staff Master', route: '/master/staff', detail: 'IAHS–TRMS employee code mapping' },
    {
      label: 'Attendance Report',
      route: '/master/attendance',
      detail: 'Monthly employee attendance by company',
    },
    { label: 'Customer Master', detail: 'Customers and payer accounts' },
    { label: 'Location Master', detail: 'Depots, ports and delivery points' },
    { label: 'Distance Master', detail: 'Route distances between locations' },
    { label: 'Commodity Master', detail: 'Cargo commodity types' },
    { label: 'Expense Type', route: '/master/expense-type', detail: 'Trip expense categories' },
    { label: 'Asset Master', detail: 'Fixed asset register' },
    { label: 'Inventory / Items', detail: 'Parts and stock items' },
    { label: 'Lead Master', detail: 'Sales leads' },
    { label: 'Free Days', detail: 'Demurrage-free day rules' },
    {
      label: 'Guideline Values',
      route: '/master/guideline',
      detail: 'Operational guideline parameters',
    },
    {
      label: 'Replacement Planner',
      route: '/master/replacement',
      detail: 'Warranty, lifetime and replacement reminders',
    },
    { label: 'Schedules', detail: 'Truck and driver schedules' },
  ];

  protected readonly migrated = this.items.filter((i) => i.route).length;
}
