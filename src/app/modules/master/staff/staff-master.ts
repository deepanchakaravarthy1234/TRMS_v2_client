import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';

import { ApiFailure } from '../../../core/http/api.models';
import { NotificationService } from '../../../core/notification/notification.service';
import { Panel } from '../../../shared/ui/panel/panel';
import { Option, StaffListRow } from './staff.models';
import { StaffService } from './staff.service';

/**
 * Staff Master — the IAHS/TRMS employee-code mapping screen.
 *
 * <p>One component rather than the list-screen-plus-form-screen split used elsewhere in Master:
 * legacy's own {@code staffListCtrl.js} handles add and list in a single controller and view, and
 * the screen is small enough (two fields) that reproducing that shape is more honest than
 * splitting it to match this app's other, larger Master screens.
 *
 * <p>No edit or view — legacy never had either; see the backend's {@code StaffController} note.
 * Delete is keyed on the IAHS code, the only key this screen has ever exposed to the user.
 */
@Component({
  selector: 'app-staff-master',
  imports: [ReactiveFormsModule, Panel],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <header class="head">
      <div>
        <h1 class="head__title">Staff Master</h1>
        <p class="head__sub">IAHS ↔ TRMS employee code mapping — {{ mappings().length }} mapped</p>
      </div>
    </header>

    <trms-panel title="Add Mapping">
      <form class="add-form" [formGroup]="form" (ngSubmit)="save()" novalidate>
        <div class="row">
          <label for="iahsEmpCode">IAHS Emp Code<span class="req">*</span></label>
          <div class="ctl">
            <input id="iahsEmpCode" formControlName="iahsEmpCode" [attr.aria-invalid]="invalid('iahsEmpCode')" />
            @if (invalid('iahsEmpCode')) { <p class="err">IAHS employee code is required.</p> }
          </div>
        </div>

        <div class="row">
          <label for="trmsEmpCode">TRMS Employee<span class="req">*</span></label>
          <div class="ctl">
            <select id="trmsEmpCode" formControlName="trmsEmpCode" [attr.aria-invalid]="invalid('trmsEmpCode')">
              <option value="">--Select--</option>
              @for (option of unmappedEmployees(); track option.id) {
                <option [value]="option.id">{{ option.text }}</option>
              }
            </select>
            @if (invalid('trmsEmpCode')) { <p class="err">Select an employee.</p> }
            @if (unmappedEmployees().length === 0) {
              <p class="hint">Every employee is already mapped.</p>
            }
          </div>
        </div>

        <button type="submit" class="btn btn--primary" [disabled]="saving()">
          {{ saving() ? 'Saving…' : 'Save' }}
        </button>
      </form>
    </trms-panel>

    <trms-panel title="Mappings" (refresh)="reload()">
      <div class="tw">
        <table>
          <thead>
            <tr>
              <th>IAHS Emp Code</th>
              <th>TRMS Emp Code</th>
              <th class="actions-head">Action</th>
            </tr>
          </thead>
          <tbody>
            @for (row of mappings(); track row.iahsEmpCode) {
              <tr>
                <td class="mono">{{ row.iahsEmpCode }}</td>
                <td>{{ row.trmsDisplay ?? '—' }}</td>
                <td class="actions-cell">
                  <button type="button" class="act" (click)="confirmDelete(row)">Delete</button>
                </td>
              </tr>
            } @empty {
              <tr><td class="empty" colspan="3">No mappings yet.</td></tr>
            }
          </tbody>
        </table>
      </div>
    </trms-panel>

    @if (pending(); as target) {
      <div class="scrim" role="presentation" (click)="pending.set(null)"></div>
      <div class="dialog" role="alertdialog" aria-modal="true" aria-labelledby="confirm-title">
        <h2 id="confirm-title">Delete this mapping?</h2>
        <p>
          IAHS code <b>{{ target.iahsEmpCode }}</b> ({{ target.trmsDisplay }}) will be removed
          permanently. This cannot be undone.
        </p>
        <div class="dialog__actions">
          <button type="button" class="btn" (click)="pending.set(null)">Cancel</button>
          <button type="button" class="btn btn--danger" [disabled]="deleting()" (click)="deleteConfirmed()">
            {{ deleting() ? 'Deleting…' : 'Delete' }}
          </button>
        </div>
      </div>
    }
  `,
  styles: `
    :host { display: block; }

    .head { margin-bottom: 1.1rem; }
    .head__title { margin: 0; font-size: 1.35rem; font-weight: 700; letter-spacing: -0.02em; color: var(--trms-fg); }
    .head__sub { margin: 0.2rem 0 0; font-size: 0.8rem; color: var(--trms-muted); }

    .add-form {
      display: flex;
      align-items: flex-end;
      gap: 1.25rem;
      flex-wrap: wrap;
    }

    .row {
      display: flex;
      flex-direction: column;
      gap: 0.35rem;
      min-width: 14rem;
    }

    .row label { font-size: 0.87rem; color: var(--trms-muted); }
    .req { color: var(--trms-danger); margin-left: 2px; }

    .ctl { display: flex; flex-direction: column; gap: 0.25rem; }
    .ctl input, .ctl select { padding: 0.42rem 0.55rem; font-size: 0.88rem; }
    .ctl select { cursor: pointer; }
    .ctl :is(input, select)[aria-invalid='true'] { border-color: var(--trms-danger); }

    .err { margin: 0; font-size: 0.8rem; color: var(--trms-danger); }
    .hint { margin: 0; font-size: 0.8rem; color: var(--trms-muted); }

    /* --------------------------------------------------------------- table */
    .tw { overflow-x: auto; border: 1px solid var(--trms-border); border-radius: var(--trms-radius); background: var(--trms-surface); }
    table { border-collapse: collapse; width: 100%; font-size: 0.85rem; }
    th, td { padding: 0.6rem 0.8rem; border-bottom: 1px solid var(--trms-border); white-space: nowrap; text-align: left; }
    thead th {
      font-weight: 600; color: var(--trms-muted); font-size: 0.72rem; letter-spacing: 0.03em;
      text-transform: uppercase; background: var(--trms-surface-sunk);
    }
    .actions-head { text-align: center; }
    tbody tr:hover { background: var(--trms-surface-hover); }
    tbody tr:last-child td { border-bottom: none; }
    .mono { font-variant-numeric: tabular-nums; }
    .empty { text-align: center; padding: 2rem 0.75rem; color: var(--trms-muted); font-style: italic; white-space: normal; }

    .actions-cell { text-align: center; }
    .act {
      padding: 0.34rem 0.9rem;
      border: 1px solid var(--trms-border);
      border-radius: var(--trms-radius);
      background: transparent;
      color: var(--trms-danger);
      font: inherit;
      font-size: 0.78rem;
      font-weight: 600;
      cursor: pointer;
    }
    .act:hover { background: var(--trms-danger-soft); border-color: var(--trms-danger); }

    /* ------------------------------------------------------------ confirm */
    .scrim { position: fixed; inset: 0; background: rgb(0 0 0 / 40%); z-index: 40; }
    .dialog {
      position: fixed; top: 50%; left: 50%; transform: translate(-50%, -50%); z-index: 41;
      width: min(28rem, calc(100vw - 2rem)); padding: 1.5rem;
      border: 1px solid var(--trms-border); border-radius: var(--trms-radius);
      background: var(--trms-surface); box-shadow: 0 10px 40px rgb(0 0 0 / 22%);
    }
    .dialog h2 { margin: 0 0 0.6rem; font-size: 1.1rem; font-weight: 700; color: var(--trms-fg); }
    .dialog p { margin: 0 0 1.3rem; font-size: 0.9rem; line-height: 1.55; color: var(--trms-muted); }
    .dialog__actions { display: flex; justify-content: flex-end; gap: 0.6rem; }
    .btn--danger { background: var(--trms-danger); border-color: var(--trms-danger); color: #fff; }
    .btn--danger:hover:not(:disabled) { filter: brightness(1.08); }
  `,
})
export class StaffMaster {
  private readonly formBuilder = inject(FormBuilder);
  private readonly staffService = inject(StaffService);
  private readonly notifications = inject(NotificationService);

  protected readonly mappings = signal<readonly StaffListRow[]>([]);
  protected readonly unmappedEmployees = signal<readonly Option[]>([]);
  protected readonly saving = signal(false);
  protected readonly deleting = signal(false);
  protected readonly pending = signal<StaffListRow | null>(null);

  protected readonly form = this.formBuilder.nonNullable.group({
    iahsEmpCode: ['', Validators.required],
    trmsEmpCode: ['', Validators.required],
  });

  constructor() {
    this.reload();
    this.loadUnmapped();
  }

  protected invalid(name: keyof typeof this.form.controls): boolean {
    const control = this.form.controls[name];
    return control.invalid && (control.touched || control.dirty);
  }

  protected reload(): void {
    this.staffService.list().subscribe({
      next: (rows) => this.mappings.set(rows),
      error: (error: unknown) =>
        this.notifications.error(
          error instanceof ApiFailure ? error.message : 'Mappings could not be loaded.',
        ),
    });
  }

  private loadUnmapped(): void {
    this.staffService.unmappedEmployees().subscribe((options) => this.unmappedEmployees.set(options));
  }

  protected save(): void {
    if (this.saving()) {
      return;
    }
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      this.notifications.error('Fix the highlighted fields before saving.');
      return;
    }

    this.saving.set(true);
    const { iahsEmpCode, trmsEmpCode } = this.form.getRawValue();
    this.staffService.create(iahsEmpCode.trim(), trmsEmpCode).subscribe({
      next: () => {
        this.saving.set(false);
        this.form.reset({ iahsEmpCode: '', trmsEmpCode: '' });
        this.notifications.success('Mapping created.');
        this.reload();
        this.loadUnmapped();
      },
      error: (error: unknown) => {
        this.saving.set(false);
        this.notifications.error(
          error instanceof ApiFailure ? error.message : 'The mapping could not be saved.',
        );
      },
    });
  }

  protected confirmDelete(row: StaffListRow): void {
    this.pending.set(row);
  }

  protected deleteConfirmed(): void {
    const target = this.pending();
    if (!target || this.deleting()) {
      return;
    }

    this.deleting.set(true);
    this.staffService.delete(target.iahsEmpCode).subscribe({
      next: () => {
        this.deleting.set(false);
        this.pending.set(null);
        this.notifications.success(`${target.iahsEmpCode} deleted.`);
        this.reload();
        this.loadUnmapped();
      },
      error: (error: unknown) => {
        this.deleting.set(false);
        this.pending.set(null);
        this.notifications.error(
          error instanceof ApiFailure ? error.message : 'The mapping could not be deleted.',
        );
      },
    });
  }
}
