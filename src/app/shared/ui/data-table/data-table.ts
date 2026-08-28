import { ChangeDetectionStrategy, Component, computed, input, output, signal } from '@angular/core';

/**
 * One column of a {@link DataTable}.
 *
 * <p>`value` returns the display text rather than the raw field, so formatting (dates, container
 * lists, currency) lives with the column definition instead of being baked into the row model.
 */
export interface ColumnDef<T> {
  readonly key: string;
  readonly header: string;
  /** Defaults to true — legacy made almost every dashboard column sortable. */
  readonly sortable?: boolean;
  readonly align?: 'left' | 'right' | 'center';
  readonly value: (row: T) => string;
}

/**
 * A button in the trailing action column.
 *
 * <p>`id` identifies which button was pressed when a table offers more than one, and `variant`
 * marks a destructive action so it reads differently before it is clicked rather than only in the
 * confirmation that follows.
 */
export interface ActionDef {
  readonly header: string;
  readonly label: string;
  readonly id?: string;
  readonly variant?: 'default' | 'danger';
}

/** Which button was pressed, and on which row. */
export interface ActionEvent<T> {
  readonly id: string;
  readonly row: T;
}

type SortDirection = 'asc' | 'desc';

/**
 * The sortable, client-paginated table used by every list panel on the legacy TRMS dashboard —
 * same page-size selector, first/prev/next/last controls, and "Showing page X of Y" footer.
 *
 * <p>Sorting and paging are done in the browser over the full row set. That matches how the legacy
 * dashboard behaved (each panel fetched its rows once), and these panels are small by nature —
 * trucks free in 48 hours, bookings awaiting allocation. A panel that ever returns thousands of rows
 * should move to server-side paging rather than growing this component.
 *
 * <p>Colours come from the global --trms-* tokens, never from literals, so every table in the
 * application looks the same and a palette change stays a one-file edit.
 */
@Component({
  selector: 'trms-data-table',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="scroll">
      <table>
        <thead>
          <tr>
            @for (column of columns(); track column.key) {
              <th
                [class.sortable]="column.sortable !== false"
                [style.text-align]="column.align ?? 'left'"
                [attr.aria-sort]="ariaSort(column)"
                (click)="column.sortable !== false && sortBy(column.key)"
              >
                <span class="th">
                  {{ column.header }}
                  @if (column.sortable !== false) {
                    <svg class="sorticon" viewBox="0 0 16 16" width="11" height="11"
                         aria-hidden="true">
                      <path d="M8 2l3 3.5H5z"
                            [class.on]="sortKey() === column.key && sortDir() === 'asc'"/>
                      <path d="M8 14l-3-3.5h6z"
                            [class.on]="sortKey() === column.key && sortDir() === 'desc'"/>
                    </svg>
                  }
                </span>
              </th>
            }
            @if (actionList().length) {
              <th class="actions-head">{{ actionHeader() }}</th>
            }
          </tr>
        </thead>

        <tbody>
          @for (row of pageRows(); track $index) {
            <tr>
              @for (column of columns(); track column.key) {
                <td [style.text-align]="column.align ?? 'left'">{{ column.value(row) }}</td>
              }
              @if (actionList().length) {
                <td class="actions-cell">
                  @for (act of actionList(); track act.id ?? act.label) {
                    <button
                      type="button"
                      class="act"
                      [class.act--danger]="act.variant === 'danger'"
                      (click)="press(act, row)"
                    >{{ act.label }}</button>
                  }
                </td>
              }
            </tr>
          } @empty {
            <tr>
              <td class="empty" [attr.colspan]="columnCount()">{{ emptyMessage() }}</td>
            </tr>
          }
        </tbody>
      </table>
    </div>

    <div class="foot">
      <label class="size">
        <span class="sr-only">Rows per page</span>
        <select [value]="pageSize()" (change)="changePageSize($event)">
          @for (size of pageSizes; track size) {
            <option [value]="size">{{ size }}</option>
          }
        </select>
      </label>

      <nav class="pager" aria-label="Pagination">
        <button type="button" [disabled]="page() === 1" (click)="goTo(1)" aria-label="First page">&#8676;</button>
        <button type="button" [disabled]="page() === 1" (click)="goTo(page() - 1)" aria-label="Previous page">&#8592;</button>
        <span class="pager__current" aria-current="page">{{ page() }}</span>
        <button type="button" [disabled]="page() === totalPages()" (click)="goTo(page() + 1)" aria-label="Next page">&#8594;</button>
        <button type="button" [disabled]="page() === totalPages()" (click)="goTo(totalPages())" aria-label="Last page">&#8677;</button>
      </nav>

      <p class="count">Showing page {{ page() }} of {{ totalPages() }}</p>
    </div>
  `,
  styles: `
    :host { display: block; }

    .scroll {
      overflow-x: auto;
      border: 1px solid var(--trms-border);
      border-radius: var(--trms-radius);
      background: var(--trms-surface);
    }

    table { border-collapse: collapse; width: 100%; font-size: 0.82rem; }

    th, td {
      padding: 0.6rem 0.8rem;
      border-bottom: 1px solid var(--trms-border);
      white-space: nowrap;
    }

    thead th {
      font-weight: 600;
      color: var(--trms-muted);
      font-size: 0.72rem;
      letter-spacing: 0.03em;
      text-transform: uppercase;
      background: var(--trms-surface-sunk);
      user-select: none;
    }

    thead th.sortable { cursor: pointer; }
    thead th.sortable:hover { color: var(--trms-fg); }

    .th { display: inline-flex; align-items: center; gap: 0.4rem; }

    /* Sort arrows tint from tokens: the inactive pair sits back, the active one takes
       the text colour. Bound as classes rather than fill attributes so no colour literal
       ends up in the template. */
    .sorticon path { fill: var(--trms-muted); opacity: 0.45; }
    .sorticon path.on { fill: var(--trms-accent); opacity: 1; }

    tbody td { color: var(--trms-fg); }
    tbody tr { transition: background 0.14s ease; }
    tbody tr:hover { background: var(--trms-surface-hover); }
    tbody tr:last-child td { border-bottom: none; }

    td.empty {
      text-align: center;
      padding: 2rem 0.75rem;
      color: var(--trms-muted);
      font-style: italic;
      white-space: normal;
    }

    /* Buttons sit centred under the column heading, which is also centred — a left-aligned
       pair under a left-aligned label drifts away from it as the column widens. */
    .actions-head { text-align: center; }

    .actions-cell {
      display: flex;
      justify-content: center;
      gap: 0.4rem;
    }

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
      transition: background 0.16s ease, border-color 0.16s ease;

      &:hover {
        background: var(--trms-accent-hover);
        border-color: var(--trms-accent-hover);
      }
    }

    /* Destructive actions are outlined rather than filled: a row of solid buttons where one
       deletes invites the wrong click. */
    .act--danger {
      background: transparent;
      border-color: var(--trms-border);
      color: var(--trms-danger);

      &:hover {
        background: var(--trms-danger-soft);
        border-color: var(--trms-danger);
      }
    }

    .foot {
      display: flex;
      align-items: center;
      gap: 1rem;
      flex-wrap: wrap;
      padding: 0.7rem 0.25rem 0.1rem;
    }

    .size select {
      padding: 0.3rem 0.5rem;
      font-size: 0.78rem;
    }

    .pager {
      display: flex;
      align-items: center;
      gap: 0.3rem;
      margin: 0 auto;

      button {
        min-width: 2rem;
        padding: 0.28rem 0.55rem;
        border: 1px solid var(--trms-border);
        border-radius: var(--trms-radius);
        background: var(--trms-surface);
        color: var(--trms-muted);
        font: inherit;
        font-size: 0.85rem;
        cursor: pointer;
        transition: background 0.16s ease, color 0.16s ease;

        &:hover:not(:disabled) {
          background: var(--trms-surface-hover);
          color: var(--trms-fg);
        }
        &:disabled { opacity: 0.35; cursor: not-allowed; }
      }
    }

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
      position: absolute;
      width: 1px; height: 1px;
      padding: 0; margin: -1px;
      overflow: hidden;
      clip: rect(0, 0, 0, 0);
      white-space: nowrap;
      border: 0;
    }

    @media (prefers-reduced-motion: reduce) {
      tbody tr, .act, .pager button { transition: none; }
    }
  `,
})
export class DataTable<T> {
  readonly columns = input.required<readonly ColumnDef<T>[]>();
  readonly rows = input.required<readonly T[]>();

  /** Single trailing button. Kept for callers that only need one. */
  readonly action = input<ActionDef | null>(null);

  /** Two or more trailing buttons. Takes precedence over {@link action} when both are set. */
  readonly actions = input<readonly ActionDef[] | null>(null);

  readonly emptyMessage = input('No records to display.');

  /** Fires for any button. `id` falls back to the label when the caller did not set one. */
  readonly actionSelect = output<ActionEvent<T>>();

  /** Fires only for a single-action table, so existing callers keep working unchanged. */
  readonly actionClick = output<T>();

  protected readonly pageSizes = [10, 25, 50, 100] as const;

  protected readonly page = signal(1);
  protected readonly pageSize = signal(10);
  protected readonly sortKey = signal<string | null>(null);
  protected readonly sortDir = signal<SortDirection>('asc');

  protected readonly actionList = computed<readonly ActionDef[]>(() => {
    const many = this.actions();
    if (many && many.length) {
      return many;
    }
    const one = this.action();
    return one ? [one] : [];
  });

  protected readonly actionHeader = computed(() => this.actionList()[0]?.header ?? 'Action');

  protected readonly columnCount = computed(
    () => this.columns().length + (this.actionList().length ? 1 : 0),
  );

  private readonly sortedRows = computed(() => {
    const key = this.sortKey();
    const rows = [...this.rows()];
    if (!key) {
      return rows;
    }

    const column = this.columns().find((c) => c.key === key);
    if (!column) {
      return rows;
    }

    const direction = this.sortDir() === 'asc' ? 1 : -1;
    // Compares the rendered text, so a column sorts the way it reads on screen. `numeric: true`
    // keeps "Trip 2" before "Trip 10" instead of the pure-lexicographic reverse.
    return rows.sort(
      (a, b) =>
        direction *
        column.value(a).localeCompare(column.value(b), undefined, { numeric: true, sensitivity: 'base' }),
    );
  });

  protected readonly totalPages = computed(() =>
    Math.max(1, Math.ceil(this.sortedRows().length / this.pageSize())),
  );

  protected readonly pageRows = computed(() => {
    // Clamped rather than read raw: shrinking the row set (a refresh returning fewer rows) can
    // leave `page` past the end, which would render an empty table with no way back.
    const page = Math.min(this.page(), this.totalPages());
    const start = (page - 1) * this.pageSize();
    return this.sortedRows().slice(start, start + this.pageSize());
  });

  protected press(act: ActionDef, row: T): void {
    this.actionSelect.emit({ id: act.id ?? act.label, row });
    if (this.actionList().length === 1) {
      this.actionClick.emit(row);
    }
  }

  protected sortBy(key: string): void {
    if (this.sortKey() === key) {
      this.sortDir.update((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      this.sortKey.set(key);
      this.sortDir.set('asc');
    }
    this.page.set(1);
  }

  protected ariaSort(column: ColumnDef<T>): 'ascending' | 'descending' | 'none' | null {
    if (column.sortable === false) {
      return null;
    }
    if (this.sortKey() !== column.key) {
      return 'none';
    }
    return this.sortDir() === 'asc' ? 'ascending' : 'descending';
  }

  protected goTo(page: number): void {
    this.page.set(Math.min(Math.max(1, page), this.totalPages()));
  }

  protected changePageSize(event: Event): void {
    this.pageSize.set(Number((event.target as HTMLSelectElement).value));
    this.page.set(1);
  }
}
