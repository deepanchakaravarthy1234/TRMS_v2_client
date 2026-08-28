import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  computed,
  inject,
  input,
  signal,
} from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';

import { ApiFailure } from '../../../core/http/api.models';
import { NotificationService } from '../../../core/notification/notification.service';
import { Panel } from '../../../shared/ui/panel/panel';
import { STATUS_OPTIONS } from './expense-type.models';
import { ExpenseTypeService } from './expense-type.service';

/**
 * Expense Type — create / edit screen.
 *
 * <p>Two fields, matching legacy's Add form exactly: the expense-type text and a status flag.
 * Status uses legacy's own hardcoded Active/InActive list, not a lookup query. Unlike legacy, Edit
 * actually works here — see `ExpenseTypeQueryUtil` on the backend for why legacy's never did.
 */
@Component({
  selector: 'app-expense-type-form',
  imports: [ReactiveFormsModule, Panel],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <form class="expense-type-form" [formGroup]="form" (ngSubmit)="save()" novalidate>

      <header class="head">
        <div>
          <h1 class="head__title">Expense Type</h1>
          <p class="head__sub">
            {{ isEdit() ? 'Editing an existing expense type' : 'Adding a new expense type' }}
          </p>
        </div>
      </header>

      @if (loadError(); as message) {
        <p class="load-error" role="alert">{{ message }}</p>
      }

      <trms-panel [title]="isEdit() ? 'Edit Expense Type' : 'Add Expense Type'">
        <div class="sheet">
          <div class="row">
            <label for="expenseTypeText">Expense Type<span class="req">*</span></label>
            <div class="ctl">
              <input id="expenseTypeText" formControlName="expenseTypeText"
                     [attr.aria-invalid]="invalid('expenseTypeText')" />
              @if (invalid('expenseTypeText')) { <p class="err">Expense type is required.</p> }
            </div>
          </div>

          <div class="row">
            <label for="status">Status<span class="req">*</span></label>
            <div class="ctl">
              <select id="status" formControlName="status">
                @for (option of statusOptions; track option) {
                  <option [value]="option">{{ option }}</option>
                }
              </select>
            </div>
          </div>

          <div class="actions">
            <button type="button" class="btn" (click)="cancel()">Cancel</button>
            <button type="submit" class="btn btn--primary" [disabled]="saving()">
              {{ saving() ? 'Saving…' : isEdit() ? 'Update' : 'Save' }}
            </button>
          </div>
        </div>
      </trms-panel>
    </form>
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

    .load-error {
      margin: 0 0 1rem;
      padding: 0.75rem 1rem;
      border: 1px solid var(--trms-danger);
      border-radius: var(--trms-radius);
      background: var(--trms-danger-soft);
      color: var(--trms-danger);
      font-size: 0.9rem;
    }

    .sheet {
      padding: 0.2rem;
      max-width: 30rem;
      display: flex;
      flex-direction: column;
      gap: 0.9rem;
    }

    .row {
      display: grid;
      grid-template-columns: minmax(110px, 150px) minmax(0, 1fr);
      align-items: start;
      gap: 0 0.9rem;
    }

    .row > label {
      padding-top: 0.48rem;
      text-align: right;
      font-size: 0.87rem;
      color: var(--trms-muted);
      line-height: 1.3;
      overflow-wrap: anywhere;
    }

    .req { color: var(--trms-danger); margin-left: 2px; }

    .ctl {
      display: flex;
      flex-direction: column;
      gap: 0.25rem;
      min-width: 0;
    }

    .ctl input, .ctl select {
      width: 100%;
      padding: 0.42rem 0.55rem;
      font-size: 0.88rem;
    }

    .ctl select { cursor: pointer; }

    .ctl :is(input, select)[aria-invalid='true'] {
      border-color: var(--trms-danger);
    }

    .err, .hint { margin: 0; font-size: 0.8rem; line-height: 1.4; }
    .err { color: var(--trms-danger); }
    .hint { color: var(--trms-muted); }

    .actions {
      display: flex;
      justify-content: flex-end;
      gap: 0.6rem;
      margin-top: 0.6rem;
      padding-top: 1rem;
      border-top: 1px solid var(--trms-border);
    }

    @media (max-width: 560px) {
      .row { grid-template-columns: minmax(0, 1fr); gap: 0.3rem; }
      .row > label { text-align: left; padding-top: 0; }
      .actions .btn { flex: 1 1 auto; }
    }
  `,
})
export class ExpenseTypeForm implements OnInit {
  /** Route param — undefined on /master/expense-type/new. */
  readonly id = input<string>();

  private readonly formBuilder = inject(FormBuilder);
  private readonly expenseTypeService = inject(ExpenseTypeService);
  private readonly notifications = inject(NotificationService);
  private readonly router = inject(Router);

  protected readonly isEdit = computed(() => this.id() !== undefined);
  protected readonly saving = signal(false);
  protected readonly loadError = signal<string | null>(null);
  protected readonly statusOptions = STATUS_OPTIONS;

  protected readonly form = this.formBuilder.nonNullable.group({
    expenseTypeText: ['', [Validators.required, Validators.maxLength(200)]],
    status: ['Active' as 'Active' | 'InActive', Validators.required],
  });

  ngOnInit(): void {
    const raw = this.id();
    if (raw === undefined || raw === '') {
      return;
    }

    const expenceTypeId = Number(raw);
    if (Number.isNaN(expenceTypeId)) {
      this.loadError.set(`"${raw}" is not a valid expense type id.`);
      return;
    }

    this.expenseTypeService.byId(expenceTypeId).subscribe({
      next: (record) => this.form.patchValue({
        expenseTypeText: record.expenseTypeText,
        status: record.status,
      }),
      error: (error: unknown) =>
        this.loadError.set(
          error instanceof ApiFailure ? error.message : 'Expense type could not be loaded.',
        ),
    });
  }

  protected invalid(name: keyof typeof this.form.controls): boolean {
    const control = this.form.controls[name];
    return control.invalid && (control.touched || control.dirty);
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
    const v = this.form.getRawValue();
    const record = { expenseTypeText: v.expenseTypeText.trim(), status: v.status };
    const existingId = this.id() === undefined ? null : Number(this.id());
    const call = existingId === null
      ? this.expenseTypeService.create(record)
      : this.expenseTypeService.update(existingId, record);

    call.subscribe({
      next: (saved) => {
        this.saving.set(false);
        this.notifications.success(
          `${saved.expenseTypeText} ${existingId === null ? 'created' : 'updated'}.`,
        );
        void this.router.navigate(['/master/expense-type']);
      },
      error: (error: unknown) => {
        this.saving.set(false);
        this.notifications.error(
          error instanceof ApiFailure ? error.message : 'The expense type could not be saved.',
        );
      },
    });
  }

  protected cancel(): void {
    void this.router.navigate(['/master/expense-type']);
  }
}
