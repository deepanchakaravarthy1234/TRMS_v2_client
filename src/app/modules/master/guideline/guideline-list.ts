import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';

import { ApiFailure } from '../../../core/http/api.models';
import { NotificationService } from '../../../core/notification/notification.service';
import { ActionDef, ActionEvent, ColumnDef, DataTable } from '../../../shared/ui/data-table/data-table';
import { Panel } from '../../../shared/ui/panel/panel';
import { GuidelineListRow } from './guideline.models';
import { GuidelineService } from './guideline.service';

/**
 * Guideline Values — list screen.
 *
 * <p>Columns are exactly the legacy `GuidelineValuesQueryUtil.list` projection: From/To Location and
 * the three breakeven figures. No paging or client-side filter — legacy's own list query has neither,
 * and this is a From/To lane reference table (6 rows today), not a transaction log.
 *
 * <p>Delete cascades to fuel/mileage/road-user/MRG rows on the server, unlike legacy, which orphaned
 * them — see `GuidelineQueryUtil` on the backend.
 */
@Component({
  selector: 'app-guideline-list',
  imports: [DataTable, Panel, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <header class="head">
      <div>
        <h1 class="head__title">Guideline Values</h1>
        <p class="head__sub">{{ rows().length }} lane guidelines</p>
      </div>

      <a class="btn btn--primary" routerLink="/master/guideline/new">
        <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor"
             stroke-width="2.5" stroke-linecap="round" aria-hidden="true">
          <path d="M12 5v14M5 12h14"/>
        </svg>
        Add Guideline Value
      </a>
    </header>

    <trms-panel title="Guideline Values" (refresh)="reload()">
      <trms-data-table
        [columns]="columns"
        [rows]="rows()"
        [actions]="rowActions"
        emptyMessage="No guideline values yet."
        (actionSelect)="onAction($event)"
      />
    </trms-panel>

    @if (pending(); as target) {
      <div class="scrim" role="presentation" (click)="close()"></div>
      <div class="dialog" role="alertdialog" aria-modal="true" aria-labelledby="confirm-title">
        <h2 id="confirm-title">Delete this guideline value?</h2>
        <p>
          <b>{{ target.fromLocationName }} &rarr; {{ target.toLocationName }}</b> and its Fuel,
          Mileage, Road User and MRG rows will be removed permanently. This cannot be undone.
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
export class GuidelineList {
  private readonly guidelineService = inject(GuidelineService);
  private readonly notifications = inject(NotificationService);
  private readonly router = inject(Router);

  protected readonly rows = signal<readonly GuidelineListRow[]>([]);

  /** The row awaiting confirmation, or null when the dialog is closed. */
  protected readonly pending = signal<GuidelineListRow | null>(null);
  protected readonly busy = signal(false);

  protected readonly columns: readonly ColumnDef<GuidelineListRow>[] = [
    { key: 'guidelineValuesId', header: 'ID', align: 'right', value: (r) => String(r.guidelineValuesId) },
    { key: 'fromLocationName', header: 'From Location', value: (r) => r.fromLocationName ?? '' },
    { key: 'toLocationName', header: 'To Location', value: (r) => r.toLocationName ?? '' },
    { key: 'breakevenRate', header: 'Breakeven Rate', align: 'right', value: (r) => format(r.breakevenRate) },
    { key: 'breakevenMielage', header: 'Breakeven Mileage', align: 'right', value: (r) => format(r.breakevenMielage) },
    { key: 'breakevenNoOfDays', header: 'Breakeven Days', align: 'right', value: (r) => format(r.breakevenNoOfDays) },
  ];

  protected readonly rowActions: readonly ActionDef[] = [
    { header: 'Action', id: 'edit', label: 'Edit' },
    { header: 'Action', id: 'delete', label: 'Delete', variant: 'danger' },
  ];

  constructor() {
    this.reload();
  }

  protected reload(): void {
    this.guidelineService.list().subscribe((rows) => this.rows.set(rows));
  }

  protected onAction(event: ActionEvent<GuidelineListRow>): void {
    if (event.id === 'edit') {
      void this.router.navigate(['/master/guideline', event.row.guidelineValuesId, 'edit']);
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
    this.guidelineService.delete(target.guidelineValuesId).subscribe({
      next: () => {
        this.busy.set(false);
        this.close();
        this.notifications.success('Guideline value deleted.');
        this.reload();
      },
      error: (error: unknown) => {
        this.busy.set(false);
        this.close();
        this.notifications.error(
          error instanceof ApiFailure ? error.message : 'The guideline value could not be deleted.',
        );
      },
    });
  }
}

function format(value: number | null): string {
  return value === null ? '' : String(value);
}
