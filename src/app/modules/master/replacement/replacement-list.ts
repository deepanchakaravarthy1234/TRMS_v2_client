import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';

import { ApiFailure } from '../../../core/http/api.models';
import { NotificationService } from '../../../core/notification/notification.service';
import { ActionDef, ActionEvent, ColumnDef, DataTable } from '../../../shared/ui/data-table/data-table';
import { Panel } from '../../../shared/ui/panel/panel';
import { ReplacementRecord } from './replacement.models';
import { ReplacementService } from './replacement.service';

/**
 * Replacement Planner — list screen.
 *
 * <p>Columns are the legacy `ReplacementQueryUtil.list` projection. No paging or filter — legacy's
 * own list has neither, and this is a manual reminder log (3 rows today), not a transaction log.
 *
 * <p>The category name column can read blank: `item_category` has zero rows in this database today
 * (see `ReplacementQueryUtil`'s class doc on the backend), so every existing record's item name is
 * currently unresolved — a data gap, not a bug in this screen.
 */
@Component({
  selector: 'app-replacement-list',
  imports: [DataTable, Panel, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <header class="head">
      <div>
        <h1 class="head__title">Replacement Planner</h1>
        <p class="head__sub">{{ rows().length }} reminders</p>
      </div>

      <a class="btn btn--primary" routerLink="/master/replacement/new">
        <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor"
             stroke-width="2.5" stroke-linecap="round" aria-hidden="true">
          <path d="M12 5v14M5 12h14"/>
        </svg>
        Add Reminder
      </a>
    </header>

    <trms-panel title="Replacement Planner" (refresh)="reload()">
      <trms-data-table
        [columns]="columns"
        [rows]="rows()"
        [actions]="rowActions"
        emptyMessage="No replacement reminders yet."
        (actionSelect)="onAction($event)"
      />
    </trms-panel>

    @if (pending(); as target) {
      <div class="scrim" role="presentation" (click)="close()"></div>
      <div class="dialog" role="alertdialog" aria-modal="true" aria-labelledby="confirm-title">
        <h2 id="confirm-title">Delete this reminder?</h2>
        <p><b>{{ target.replacementCode }}</b> will be removed permanently. This cannot be undone.</p>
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
export class ReplacementList {
  private readonly replacementService = inject(ReplacementService);
  private readonly notifications = inject(NotificationService);
  private readonly router = inject(Router);

  protected readonly rows = signal<readonly ReplacementRecord[]>([]);

  protected readonly pending = signal<ReplacementRecord | null>(null);
  protected readonly busy = signal(false);

  protected readonly columns: readonly ColumnDef<ReplacementRecord>[] = [
    { key: 'itemCategoryName', header: 'Item', value: (r) => r.itemCategoryName ?? '' },
    { key: 'warrantyTill', header: 'Warranty Till', value: (r) => format(r.warrantyTill) },
    { key: 'lifeTime', header: 'Approx. Lifetime', value: (r) => format(r.lifeTime) },
    { key: 'replacementRemainder', header: 'Reminder', value: (r) => format(r.replacementRemainder) },
    { key: 'replacementValue', header: 'Replacement Value', align: 'right', value: (r) => r.replacementValue ?? '' },
  ];

  protected readonly rowActions: readonly ActionDef[] = [
    { header: 'Action', id: 'edit', label: 'Edit' },
    { header: 'Action', id: 'delete', label: 'Delete', variant: 'danger' },
  ];

  constructor() {
    this.reload();
  }

  protected reload(): void {
    this.replacementService.list().subscribe((rows) => this.rows.set(rows));
  }

  protected onAction(event: ActionEvent<ReplacementRecord>): void {
    if (event.id === 'edit') {
      void this.router.navigate(['/master/replacement', event.row.replacementId, 'edit']);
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
    this.replacementService.delete(target.replacementId).subscribe({
      next: () => {
        this.busy.set(false);
        this.close();
        this.notifications.success('Reminder deleted.');
        this.reload();
      },
      error: (error: unknown) => {
        this.busy.set(false);
        this.close();
        this.notifications.error(
          error instanceof ApiFailure ? error.message : 'The reminder could not be deleted.',
        );
      },
    });
  }
}

function format(iso: string | null): string {
  if (!iso) {
    return '';
  }
  const [datePart, timePart] = iso.split('T');
  return timePart ? `${datePart} ${timePart.slice(0, 5)}` : datePart;
}
