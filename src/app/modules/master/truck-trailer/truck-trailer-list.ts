import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';

import { ApiFailure } from '../../../core/http/api.models';
import { NotificationService } from '../../../core/notification/notification.service';
import { ActionDef, ActionEvent, ColumnDef, DataTable } from '../../../shared/ui/data-table/data-table';
import { Panel } from '../../../shared/ui/panel/panel';
import { TruckTrailerListRow } from './truck-trailer.models';
import { TruckTrailerService } from './truck-trailer.service';

/**
 * Truck-Trailer Mapping — list screen.
 *
 * <p>Same header + {@link Panel} + {@link DataTable} composition as Truck and Trailer Master, so
 * all three Master screens read identically. Columns are the legacy `list` projection, newest
 * mapping first.
 *
 * <p>Delete is refused by the backend, with a message, whenever trips are still planned against
 * the mapping — `plan_trip.truck_trailer_mapping_id` carries a real foreign key back to this
 * table, so legacy's own raw delete already failed in that case; only the message is new.
 */
@Component({
  selector: 'app-truck-trailer-list',
  imports: [DataTable, Panel, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <header class="head">
      <div>
        <h1 class="head__title">Truck-Trailer Mapping</h1>
        <p class="head__sub">Mapping register — {{ mappings().length }} mappings</p>
      </div>

      <a class="btn btn--primary" routerLink="/master/truck-trailer/new">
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
          placeholder="Search truck reg no, plate or trailer…"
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
            <b>{{ target.truckRegNo }}</b> / <b>{{ target.trailerNo }}</b>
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
export class TruckTrailerList {
  private readonly truckTrailerService = inject(TruckTrailerService);
  private readonly notifications = inject(NotificationService);
  private readonly router = inject(Router);

  protected readonly mappings = signal<readonly TruckTrailerListRow[]>([]);
  protected readonly query = signal('');

  protected readonly pending = signal<TruckTrailerListRow | null>(null);
  protected readonly busy = signal(false);
  protected readonly blocked = signal<string | null>(null);

  protected readonly filtered = computed(() => {
    const q = this.query().trim().toLowerCase();
    if (!q) {
      return this.mappings();
    }
    return this.mappings().filter((m) =>
      [m.truckRegNo, m.licensePlate, m.trailerNo].some((v) => v.toLowerCase().includes(q)),
    );
  });

  protected readonly columns: readonly ColumnDef<TruckTrailerListRow>[] = [
    { key: 'truckRegNo', header: 'Truck Reg No', value: (r) => r.truckRegNo },
    { key: 'licensePlate', header: 'Plate No', value: (r) => r.licensePlate },
    { key: 'trailerNo', header: 'Trailer', value: (r) => r.trailerNo },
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
    this.truckTrailerService.list().subscribe({
      next: (rows) => this.mappings.set(rows),
      error: (error: unknown) =>
        this.notifications.error(
          error instanceof ApiFailure ? error.message : 'Mappings could not be loaded.',
        ),
    });
  }

  protected onAction(event: ActionEvent<TruckTrailerListRow>): void {
    if (event.id === 'edit') {
      void this.router.navigate(['/master/truck-trailer', event.row.truckTrailerMappingId, 'edit']);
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
    this.truckTrailerService.delete(target.truckTrailerMappingId).subscribe({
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
