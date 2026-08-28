import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';

import { ApiFailure } from '../../../core/http/api.models';
import { NotificationService } from '../../../core/notification/notification.service';
import { ActionDef, ActionEvent, ColumnDef, DataTable } from '../../../shared/ui/data-table/data-table';
import { Panel } from '../../../shared/ui/panel/panel';
import { ExpenseTypeRecord } from './expense-type.models';
import { ExpenseTypeService } from './expense-type.service';

/**
 * Expense Type — list screen.
 *
 * <p>Legacy's own grid rendered only 2 columns (Expense ID, Expense Type) with Edit/Delete icons
 * commented out of the markup — so despite `editRow`/`deleteRow` existing in the controller, there
 * was no way to trigger them, and legacy's `deleteRow` targeted the wrong table besides. This
 * screen adds the Status column legacy's Add form captured but the grid never showed, and real,
 * working Edit/Delete against the correct table.
 */
@Component({
  selector: 'app-expense-type-list',
  imports: [DataTable, Panel, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <header class="head">
      <div>
        <h1 class="head__title">Expense Type</h1>
        <p class="head__sub">{{ rows().length }} expense types</p>
      </div>

      <a class="btn btn--primary" routerLink="/master/expense-type/new">
        <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor"
             stroke-width="2.5" stroke-linecap="round" aria-hidden="true">
          <path d="M12 5v14M5 12h14"/>
        </svg>
        Add Expense Type
      </a>
    </header>

    <trms-panel title="Expense Types" (refresh)="reload()">
      <div class="tools">
        <input
          class="tools__search"
          type="search"
          placeholder="Search expense type…"
          [value]="query()"
          (input)="query.set($any($event.target).value)"
        />
      </div>

      <trms-data-table
        [columns]="columns"
        [rows]="filtered()"
        [actions]="rowActions"
        emptyMessage="No expense types match your search."
        (actionSelect)="onAction($event)"
      />
    </trms-panel>

    @if (pending(); as target) {
      <div class="scrim" role="presentation" (click)="close()"></div>
      <div class="dialog" role="alertdialog" aria-modal="true" aria-labelledby="confirm-title">
        <h2 id="confirm-title">Delete this expense type?</h2>
        <p><b>{{ target.expenseTypeText }}</b> will be removed permanently. This cannot be undone.</p>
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
export class ExpenseTypeList {
  private readonly expenseTypeService = inject(ExpenseTypeService);
  private readonly notifications = inject(NotificationService);
  private readonly router = inject(Router);

  protected readonly rows = signal<readonly ExpenseTypeRecord[]>([]);
  protected readonly query = signal('');

  protected readonly pending = signal<ExpenseTypeRecord | null>(null);
  protected readonly busy = signal(false);

  protected readonly filtered = computed(() => {
    const q = this.query().trim().toLowerCase();
    if (!q) {
      return this.rows();
    }
    return this.rows().filter((r) => r.expenseTypeText.toLowerCase().includes(q));
  });

  protected readonly columns: readonly ColumnDef<ExpenseTypeRecord>[] = [
    { key: 'expenseTypeText', header: 'Expense Type', value: (r) => r.expenseTypeText },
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
    this.expenseTypeService.list().subscribe((rows) => this.rows.set(rows));
  }

  protected onAction(event: ActionEvent<ExpenseTypeRecord>): void {
    if (event.id === 'edit') {
      void this.router.navigate(['/master/expense-type', event.row.expenceTypeId, 'edit']);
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
    this.expenseTypeService.delete(target.expenceTypeId).subscribe({
      next: () => {
        this.busy.set(false);
        this.close();
        this.notifications.success(`${target.expenseTypeText} deleted.`);
        this.reload();
      },
      error: (error: unknown) => {
        this.busy.set(false);
        this.close();
        this.notifications.error(
          error instanceof ApiFailure ? error.message : 'The expense type could not be deleted.',
        );
      },
    });
  }
}
