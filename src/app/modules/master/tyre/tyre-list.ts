import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';

import { ApiFailure } from '../../../core/http/api.models';
import { NotificationService } from '../../../core/notification/notification.service';
import { ActionDef, ActionEvent, ColumnDef, DataTable } from '../../../shared/ui/data-table/data-table';
import { Panel } from '../../../shared/ui/panel/panel';
import { TyreListRow } from './tyre.models';
import { TyreService } from './tyre.service';

/**
 * Tyre Master — list screen.
 *
 * <p>Columns are exactly the legacy `TyreQueryUtil.LIST` projection. The free-text filter matches
 * on tyre number, same as the backend's own search parameter — client-side over the loaded set,
 * the same pattern as {@code TruckList} (406 tyres today, a fleet-sized inventory, not a
 * transaction log).
 *
 * <p>Delete cascades to Repair Details rows on the server — legacy already did this correctly
 * (unlike Guideline Values, which orphaned its children).
 */
@Component({
  selector: 'app-tyre-list',
  imports: [DataTable, Panel, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <header class="head">
      <div>
        <h1 class="head__title">Tyre Master</h1>
        <p class="head__sub">{{ tyres().length }} tyres</p>
      </div>

      <a class="btn btn--primary" routerLink="/master/tyre/new">
        <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor"
             stroke-width="2.5" stroke-linecap="round" aria-hidden="true">
          <path d="M12 5v14M5 12h14"/>
        </svg>
        Add Tyre
      </a>
    </header>

    <trms-panel title="Tyres" (refresh)="reload()">
      <div class="tools">
        <input
          class="tools__search"
          type="search"
          placeholder="Search tyre number…"
          [value]="query()"
          (input)="query.set($any($event.target).value)"
        />
      </div>

      <trms-data-table
        [columns]="columns"
        [rows]="filtered()"
        [actions]="rowActions"
        emptyMessage="No tyres match your search."
        (actionSelect)="onAction($event)"
      />
    </trms-panel>

    @if (pending(); as target) {
      <div class="scrim" role="presentation" (click)="close()"></div>
      <div class="dialog" role="alertdialog" aria-modal="true" aria-labelledby="confirm-title">
        <h2 id="confirm-title">Delete this tyre?</h2>
        <p>
          <b>{{ target.tyreNo }}</b> and its Repair Details will be removed permanently.
          This cannot be undone.
        </p>
        <div class="dialog__actions">
          <button type="button" class="btn" (click)="close()">Cancel</button>
          <button type="button" class="btn btn--danger" [disabled]="busy()" (click)="confirm()">
            {{ busy() ? 'Deleting…' : 'Delete' }}
          </button>
        </div>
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
export class TyreList {
  private readonly tyreService = inject(TyreService);
  private readonly notifications = inject(NotificationService);
  private readonly router = inject(Router);

  protected readonly tyres = signal<readonly TyreListRow[]>([]);
  protected readonly query = signal('');

  protected readonly pending = signal<TyreListRow | null>(null);
  protected readonly busy = signal(false);

  protected readonly filtered = computed(() => {
    const q = this.query().trim().toLowerCase();
    if (!q) {
      return this.tyres();
    }
    return this.tyres().filter((t) => t.tyreNo.toLowerCase().includes(q));
  });

  protected readonly columns: readonly ColumnDef<TyreListRow>[] = [
    { key: 'tyreNo', header: 'Tyre No', value: (r) => r.tyreNo },
    { key: 'deliveryDate', header: 'Delivery Date', value: (r) => r.deliveryDate ?? '' },
    { key: 'guaranteeTill', header: 'Guarantee Till', value: (r) => r.guaranteeTill ?? '' },
    { key: 'vendorName', header: 'Supplier', value: (r) => r.vendorName },
    { key: 'cost', header: 'Purchase Cost (excl. VAT)', align: 'right', value: (r) => r.cost },
  ];

  protected readonly rowActions: readonly ActionDef[] = [
    { header: 'Action', id: 'edit', label: 'Edit' },
    { header: 'Action', id: 'delete', label: 'Delete', variant: 'danger' },
  ];

  constructor() {
    this.reload();
  }

  protected reload(): void {
    this.tyreService.list().subscribe((rows) => this.tyres.set(rows));
  }

  protected onAction(event: ActionEvent<TyreListRow>): void {
    if (event.id === 'edit') {
      void this.router.navigate(['/master/tyre', event.row.tyreId, 'edit']);
      return;
    }
    this.pending.set(event.row);
  }

  protected close(): void {
    this.pending.set(null);
  }

  protected confirm(): void {
    const target = this.pending();
    if (!target || this.busy()) {
      return;
    }

    this.busy.set(true);
    this.tyreService.delete(target.tyreId).subscribe({
      next: () => {
        this.busy.set(false);
        this.close();
        this.notifications.success(`${target.tyreNo} deleted.`);
        this.reload();
      },
      error: (error: unknown) => {
        this.busy.set(false);
        this.close();
        this.notifications.error(
          error instanceof ApiFailure ? error.message : 'The tyre could not be deleted.',
        );
      },
    });
  }
}
