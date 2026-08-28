import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';

import { ApiFailure } from '../../../core/http/api.models';
import { NotificationService } from '../../../core/notification/notification.service';
import {
  ActionDef,
  ActionEvent,
  ColumnDef,
  DataTable,
} from '../../../shared/ui/data-table/data-table';
import { Panel } from '../../../shared/ui/panel/panel';
import { TruckDriverListRow } from './truck-driver.models';
import { TruckDriverService } from './truck-driver.service';

/**
 * Truck-Driver Mapping — list screen.
 *
 * <p>Same header + {@link Panel} + {@link DataTable} composition as the other Master screens.
 * Columns are the legacy `list` projection, newest mapping first.
 *
 * <p>Two departures from the legacy list, both grounded in what the data actually holds:
 * the plate column comes first and is labelled honestly (legacy headed `truck_reg_no` "Truck Reg
 * No" and `license_plate` "Truck Plate No (VIN)", which is backwards — reg no holds the VIN), and
 * a row with no secondary driver shows an em dash instead of legacy's bare "-", which was the
 * visible residue of concatenating two nulls.
 *
 * <p>Delete is refused by the backend, with a message, whenever trips are planned against the
 * mapping — `plan_trip.truck_driver_mapping_id` carries a real foreign key back to this table and
 * 265 of 269 rows are referenced by it, so legacy's raw delete failed for almost every row on this
 * screen. Only the message is new.
 */
@Component({
  selector: 'app-truck-driver-list',
  imports: [DataTable, Panel, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <header class="head">
      <div>
        <h1 class="head__title">Truck-Driver Mapping</h1>
        <p class="head__sub">Driver assignment register — {{ mappings().length }} mappings</p>
      </div>

      <a class="btn btn--primary" routerLink="/master/truck-driver/new">
        <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor"
             stroke-width="2.5" stroke-linecap="round" aria-hidden="true">
          <path d="M12 5v14M5 12h14"/>
        </svg>
        Add Mapping
      </a>
    </header>

    <trms-panel title="Mappings" (refresh)="reload()">
      <div class="tools">
        <input
          class="tools__search"
          type="search"
          placeholder="Search plate, VIN or driver…"
          [value]="query()"
          (input)="query.set($any($event.target).value)"
        />
      </div>

      <trms-data-table
        [columns]="columns"
        [rows]="filtered()"
        [actions]="rowActions"
        emptyMessage="No mappings match your search."
        (actionSelect)="onAction($event)"
      />
    </trms-panel>

    @if (pending(); as target) {
      <div class="scrim" role="presentation" (click)="close()"></div>
      <div class="dialog" role="alertdialog" aria-modal="true" aria-labelledby="confirm-title">
        @if (blocked(); as reason) {
          <h2 id="confirm-title">This mapping can't be deleted</h2>
          <p>{{ reason }}</p>
          <div class="dialog__actions">
            <button type="button" class="btn" (click)="close()">Close</button>
          </div>
        } @else {
          <h2 id="confirm-title">Delete this mapping?</h2>
          <p>
            <b>{{ target.licensePlate }}</b> → <b>{{ target.driverName }}</b>
            ({{ target.fromDate }} – {{ target.toDate }}) will be removed permanently. This cannot
            be undone.
          </p>
          <div class="dialog__actions">
            <button type="button" class="btn" (click)="close()">Cancel</button>
            <button type="button" class="btn btn--danger" [disabled]="busy()" (click)="confirm()">
              {{ busy() ? 'Deleting…' : 'Delete' }}
            </button>
          </div>
        }
      </div>
    }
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

    .head__sub {
      margin: 0.2rem 0 0;
      font-size: 0.8rem;
      color: var(--trms-muted);
    }

    .tools { margin-bottom: 0.9rem; }
    .tools__search { width: min(24rem, 100%); }

    /* ------------------------------------------------------------ confirm */
    .scrim {
      position: fixed;
      inset: 0;
      background: rgb(0 0 0 / 40%);
      z-index: 40;
    }

    .dialog {
      position: fixed;
      top: 50%;
      left: 50%;
      transform: translate(-50%, -50%);
      z-index: 41;
      width: min(30rem, calc(100vw - 2rem));
      padding: 1.5rem;
      border: 1px solid var(--trms-border);
      border-radius: var(--trms-radius);
      background: var(--trms-surface);
      box-shadow: 0 10px 40px rgb(0 0 0 / 22%);

      h2 {
        margin: 0 0 0.6rem;
        font-size: 1.1rem;
        font-weight: 700;
        color: var(--trms-fg);
      }

      p {
        margin: 0 0 1.3rem;
        font-size: 0.9rem;
        line-height: 1.55;
        color: var(--trms-muted);
      }
    }

    .dialog__actions {
      display: flex;
      justify-content: flex-end;
      gap: 0.6rem;
    }

    .btn--danger {
      background: var(--trms-danger);
      border-color: var(--trms-danger);
      color: #fff;

      &:hover:not(:disabled) { filter: brightness(1.08); }
    }

    .btn svg { flex: 0 0 auto; }
  `,
})
export class TruckDriverList {
  private readonly truckDriverService = inject(TruckDriverService);
  private readonly notifications = inject(NotificationService);
  private readonly router = inject(Router);

  protected readonly mappings = signal<readonly TruckDriverListRow[]>([]);
  protected readonly query = signal('');

  protected readonly pending = signal<TruckDriverListRow | null>(null);
  protected readonly busy = signal(false);
  protected readonly blocked = signal<string | null>(null);

  protected readonly filtered = computed(() => {
    const q = this.query().trim().toLowerCase();
    if (!q) {
      return this.mappings();
    }
    return this.mappings().filter((m) =>
      [m.licensePlate, m.truckRegNo, m.driverId, m.driverName, m.secDriverName]
        .filter((v): v is string => !!v)
        .some((v) => v.toLowerCase().includes(q)),
    );
  });

  protected readonly columns: readonly ColumnDef<TruckDriverListRow>[] = [
    { key: 'licensePlate', header: 'Plate No', value: (r) => r.licensePlate },
    { key: 'truckRegNo', header: 'VIN', value: (r) => r.truckRegNo },
    {
      key: 'driverName',
      header: 'Primary Driver',
      value: (r) => `${r.driverId} — ${r.driverName}`,
    },
    {
      key: 'secDriverName',
      header: 'Secondary Driver',
      value: (r) => (r.secDriverId ? `${r.secDriverId} — ${r.secDriverName}` : '—'),
    },
    { key: 'fromDate', header: 'From', value: (r) => r.fromDate },
    { key: 'toDate', header: 'To', value: (r) => r.toDate },
  ];

  protected readonly rowActions: readonly ActionDef[] = [
    { header: 'Action', id: 'edit', label: 'Edit' },
    { header: 'Action', id: 'delete', label: 'Delete', variant: 'danger' },
  ];

  constructor() {
    this.reload();
  }

  protected reload(): void {
    this.truckDriverService.list().subscribe({
      next: (rows) => this.mappings.set(rows),
      error: (error: unknown) =>
        this.notifications.error(
          error instanceof ApiFailure ? error.message : 'Mappings could not be loaded.',
        ),
    });
  }

  protected onAction(event: ActionEvent<TruckDriverListRow>): void {
    if (event.id === 'edit') {
      void this.router.navigate(['/master/truck-driver', event.row.truckDriverMappingId, 'edit']);
      return;
    }
    this.blocked.set(null);
    this.pending.set(event.row);
  }

  protected close(): void {
    this.pending.set(null);
    this.blocked.set(null);
  }

  protected confirm(): void {
    const target = this.pending();
    if (!target || this.busy()) {
      return;
    }

    this.busy.set(true);
    this.truckDriverService.delete(target.truckDriverMappingId).subscribe({
      next: () => {
        this.busy.set(false);
        this.close();
        this.notifications.success('Mapping deleted.');
        this.reload();
      },
      error: (error: unknown) => {
        this.busy.set(false);
        if (error instanceof ApiFailure && error.status === 409) {
          this.blocked.set(error.message);
          return;
        }
        this.close();
        this.notifications.error(
          error instanceof ApiFailure ? error.message : 'The mapping could not be deleted.',
        );
      },
    });
  }
}
