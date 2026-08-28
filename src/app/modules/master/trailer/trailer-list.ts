import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';

import { ApiFailure } from '../../../core/http/api.models';
import { NotificationService } from '../../../core/notification/notification.service';
import { ActionDef, ActionEvent, ColumnDef, DataTable } from '../../../shared/ui/data-table/data-table';
import { Panel } from '../../../shared/ui/panel/panel';
import { TrailerListRow } from './trailer.models';
import { TrailerService } from './trailer.service';

/**
 * Trailer Master — list screen.
 *
 * <p>Built on the same header + {@link Panel} + {@link DataTable} composition as Truck Master, so
 * the two Master screens read identically. Columns are the legacy `TrailerQueryUtil.list`
 * projection, and the newest-first order is legacy's.
 *
 * <p>Delete removes the row, as the legacy Delete button did. The server refuses while truck
 * mappings reference the trailer and says how many — legacy answered a bare `false` and the screen
 * reported "Error in delete" whatever the cause.
 */
@Component({
  selector: 'app-trailer-list',
  imports: [DataTable, Panel, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <header class="head">
      <div>
        <h1 class="head__title">Trailer Master</h1>
        <p class="head__sub">Trailer register — {{ trailers().length }} trailers</p>
      </div>

      <a class="btn btn--primary" routerLink="/master/trailer/new">
        <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor"
             stroke-width="2.5" stroke-linecap="round" aria-hidden="true">
          <path d="M12 5v14M5 12h14"/>
        </svg>
        Add Trailer
      </a>
    </header>

    <trms-panel title="Trailers" (refresh)="reload()">
      <div class="tools">
        <input
          class="tools__search"
          type="search"
          placeholder="Search trailer number, type or capacity…"
          [value]="query()"
          (input)="query.set($any($event.target).value)"
        />
      </div>

      <trms-data-table
        [columns]="columns"
        [rows]="filtered()"
        [actions]="rowActions"
        emptyMessage="No trailers match your search."
        (actionSelect)="onAction($event)"
      />
    </trms-panel>

    @if (pending(); as target) {
      <div class="scrim" role="presentation" (click)="close()"></div>
      <div class="dialog" role="alertdialog" aria-modal="true" aria-labelledby="confirm-title">
        @if (blocked(); as reason) {
          <h2 id="confirm-title">This trailer can't be deleted</h2>
          <p>{{ reason }}</p>
          <div class="dialog__actions">
            <button type="button" class="btn" (click)="close()">Close</button>
          </div>
        } @else {
          <h2 id="confirm-title">Delete this trailer?</h2>
          <p>
            <b>{{ target.trailerNo }}</b> ({{ target.trailerType }}) will be removed permanently.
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
export class TrailerList {
  private readonly trailerService = inject(TrailerService);
  private readonly notifications = inject(NotificationService);
  private readonly router = inject(Router);

  protected readonly trailers = signal<readonly TrailerListRow[]>([]);
  protected readonly query = signal('');

  /** The row awaiting confirmation, or null when the dialog is closed. */
  protected readonly pending = signal<TrailerListRow | null>(null);
  protected readonly busy = signal(false);

  /** Set when the server refuses the delete; holds the reason it gave. */
  protected readonly blocked = signal<string | null>(null);

  protected readonly filtered = computed(() => {
    const q = this.query().trim().toLowerCase();
    if (!q) {
      return this.trailers();
    }
    return this.trailers().filter((t) =>
      [t.trailerNo, t.trailerType, t.capacity, t.remarks, String(t.refNo ?? '')]
        .some((v) => (v ?? '').toLowerCase().includes(q)),
    );
  });

  protected readonly columns: readonly ColumnDef<TrailerListRow>[] = [
    { key: 'refNo', header: 'Ref No', align: 'right', value: (r) => String(r.refNo ?? '') },
    { key: 'trailerNo', header: 'Trailer No', value: (r) => r.trailerNo },
    { key: 'trailerType', header: 'Type', value: (r) => r.trailerType ?? '' },
    { key: 'numberOfAxles', header: 'Axles', align: 'right', value: (r) => String(r.numberOfAxles ?? '') },
    { key: 'capacity', header: 'Capacity', value: (r) => r.capacity ?? '' },
    { key: 'remarks', header: 'Remarks', value: (r) => r.remarks ?? '' },
  ];

  protected readonly rowActions: readonly ActionDef[] = [
    { header: 'Action', id: 'edit', label: 'Edit' },
    { header: 'Action', id: 'delete', label: 'Delete', variant: 'danger' },
  ];

  constructor() {
    this.reload();
  }

  protected reload(): void {
    this.trailerService.list().subscribe({
      next: (rows) => this.trailers.set(rows),
      error: (error: unknown) =>
        this.notifications.error(
          error instanceof ApiFailure ? error.message : 'Trailers could not be loaded.',
        ),
    });
  }

  protected onAction(event: ActionEvent<TrailerListRow>): void {
    if (event.id === 'edit') {
      void this.router.navigate(['/master/trailer', event.row.trailerId, 'edit']);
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

  protected confirm(): void {
    const target = this.pending();
    if (!target || this.busy()) {
      return;
    }

    this.busy.set(true);
    this.trailerService.delete(target.trailerId).subscribe({
      next: () => {
        this.busy.set(false);
        this.close();
        this.notifications.success(`${target.trailerNo} deleted.`);
        this.reload();
      },
      error: (error: unknown) => {
        this.busy.set(false);
        // The dialog stays open and switches to the reason rather than closing behind a toast —
        // what the user has to do next is right there.
        if (error instanceof ApiFailure && error.status === 409) {
          this.blocked.set(error.message);
          return;
        }
        this.close();
        this.notifications.error(
          error instanceof ApiFailure ? error.message : 'The trailer could not be deleted.',
        );
      },
    });
  }
}
