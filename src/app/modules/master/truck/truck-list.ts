import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';

import { ApiFailure } from '../../../core/http/api.models';
import { NotificationService } from '../../../core/notification/notification.service';
import { ActionDef, ActionEvent, ColumnDef, DataTable } from '../../../shared/ui/data-table/data-table';
import { Panel } from '../../../shared/ui/panel/panel';
import { TruckListRow } from './truck.models';
import { TruckService } from './truck.service';

/**
 * Truck Master — list screen.
 *
 * <p>Columns are exactly the legacy `TruckQueryutil.list` projection. The free-text filter is new:
 * legacy relied on the table plugin's column sort alone, and finding one plate in a large fleet
 * meant paging. Filtering is client-side over the loaded rows, same as sorting — this list is the
 * size of the fleet, not of a transaction log.
 *
 * <p>Delete removes the row, as the legacy Delete button did. Three tables reference a truck —
 * `truck_contract`, `truck_driver_mapping`, `truck_trailer_mapping` — so the server refuses when
 * any of them still holds a row, and the dialog then switches to that reason and offers
 * deactivation instead. Legacy hit the same wall but reported it as "Unable to delete Record!",
 * which told the user nothing about what was attached or what to do next.
 */
@Component({
  selector: 'app-truck-list',
  imports: [DataTable, Panel, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <header class="head">
      <div>
        <h1 class="head__title">Truck Master</h1>
        <p class="head__sub">Fleet register — {{ trucks().length }} trucks</p>
      </div>

      <a class="btn btn--primary" routerLink="/master/truck/new">
        <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor"
             stroke-width="2.5" stroke-linecap="round" aria-hidden="true">
          <path d="M12 5v14M5 12h14"/>
        </svg>
        Add Truck
      </a>
    </header>

    <trms-panel title="Trucks" (refresh)="reload()">
      <div class="tools">
        <input
          class="tools__search"
          type="search"
          placeholder="Search plate, registration or model…"
          [value]="query()"
          (input)="query.set($any($event.target).value)"
        />
      </div>

      <trms-data-table
        [columns]="columns"
        [rows]="filtered()"
        [actions]="rowActions"
        emptyMessage="No trucks match your search."
        (actionSelect)="onAction($event)"
      />
    </trms-panel>

    @if (pending(); as target) {
      <div class="scrim" role="presentation" (click)="close()"></div>
      <div class="dialog" role="alertdialog" aria-modal="true" aria-labelledby="confirm-title">
        @if (blocked(); as reason) {
          <h2 id="confirm-title">This truck can't be deleted</h2>
          <p>{{ reason }}</p>
          <div class="dialog__actions">
            <button type="button" class="btn" (click)="close()">Cancel</button>
            <button type="button" class="btn btn--danger" [disabled]="busy()" (click)="deactivate()">
              {{ busy() ? 'Deactivating…' : 'Deactivate instead' }}
            </button>
          </div>
        } @else {
          <h2 id="confirm-title">Delete this truck?</h2>
          <p>
            <b>{{ target.licensePlate }}</b> ({{ target.model }}) will be removed permanently.
            This cannot be undone.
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
export class TruckList {
  private readonly truckService = inject(TruckService);
  private readonly notifications = inject(NotificationService);
  private readonly router = inject(Router);

  protected readonly trucks = signal<readonly TruckListRow[]>([]);
  protected readonly query = signal('');

  /** The row awaiting confirmation, or null when the dialog is closed. */
  protected readonly pending = signal<TruckListRow | null>(null);
  protected readonly busy = signal(false);

  /** Set when the server refuses the delete; holds the reason it gave. */
  protected readonly blocked = signal<string | null>(null);

  protected readonly filtered = computed(() => {
    const q = this.query().trim().toLowerCase();
    if (!q) {
      return this.trucks();
    }
    return this.trucks().filter((t) =>
      [t.licensePlate, t.truckRegNo, t.model, t.modelYear, t.status]
        .some((v) => v.toLowerCase().includes(q)),
    );
  });

  protected readonly columns: readonly ColumnDef<TruckListRow>[] = [
    { key: 'truckId', header: 'ID', align: 'right', value: (r) => String(r.truckId) },
    { key: 'licensePlate', header: 'License Plate', value: (r) => r.licensePlate },
    { key: 'truckRegNo', header: 'Registration No', value: (r) => r.truckRegNo },
    { key: 'model', header: 'Model', value: (r) => r.model },
    { key: 'modelYear', header: 'Model Year', value: (r) => r.modelYear },
    { key: 'status', header: 'Status', value: (r) => r.status },
  ];

  protected readonly rowActions: readonly ActionDef[] = [
    { header: 'Action', id: 'edit', label: 'Edit' },
    { header: 'Action', id: 'delete', label: 'Delete', variant: 'danger' },
  ];

  constructor() {
    this.reload();
  }

  protected reload(): void {
    this.truckService.list().subscribe((rows) => this.trucks.set(rows));
  }

  protected onAction(event: ActionEvent<TruckListRow>): void {
    if (event.id === 'edit') {
      void this.router.navigate(['/master/truck', event.row.truckId, 'edit']);
      return;
    }
    // Never delete straight from a row click: the buttons sit close together and the row
    // underneath is the only thing distinguishing them.
    this.blocked.set(null);
    this.pending.set(event.row);
  }

  protected close(): void {
    this.pending.set(null);
    this.blocked.set(null);
  }

  /** Deletes, matching legacy. A 409 means history is attached — offer deactivation instead. */
  protected confirm(): void {
    const target = this.pending();
    if (!target || this.busy()) {
      return;
    }

    this.busy.set(true);
    this.truckService.delete(target.truckId).subscribe({
      next: () => {
        this.busy.set(false);
        this.close();
        this.notifications.success(`${target.licensePlate} deleted.`);
        this.reload();
      },
      error: (error: unknown) => {
        this.busy.set(false);
        // The dialog stays open and switches to the blocked message rather than closing behind
        // a toast — the next action the user needs is right there.
        if (error instanceof ApiFailure && error.status === 409) {
          this.blocked.set(error.message);
          return;
        }
        this.close();
        this.notifications.error(
          error instanceof ApiFailure ? error.message : 'The truck could not be deleted.',
        );
      },
    });
  }

  protected deactivate(): void {
    const target = this.pending();
    if (!target || this.busy()) {
      return;
    }

    this.busy.set(true);
    this.truckService.deactivate(target.truckId).subscribe({
      next: () => {
        this.busy.set(false);
        this.close();
        this.notifications.success(`${target.licensePlate} deactivated.`);
        this.reload();
      },
      error: (error: unknown) => {
        this.busy.set(false);
        this.close();
        this.notifications.error(
          error instanceof ApiFailure ? error.message : 'The truck could not be deactivated.',
        );
      },
    });
  }
}
