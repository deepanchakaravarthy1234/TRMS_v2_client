import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  computed,
  inject,
  input,
  signal,
} from '@angular/core';
import {
  AbstractControl,
  FormBuilder,
  ReactiveFormsModule,
  ValidationErrors,
  Validators,
} from '@angular/forms';
import { Router } from '@angular/router';

import { ApiFailure } from '../../../core/http/api.models';
import { NotificationService } from '../../../core/notification/notification.service';
import { Panel } from '../../../shared/ui/panel/panel';
import { DriverOption, TruckDriverDetail, TruckOption } from './truck-driver.models';
import { TruckDriverService } from './truck-driver.service';

/** Legacy client-side rule: "Valid To Date should be greater than or Equal to Valid From Date". */
function dateOrderValidator(group: AbstractControl): ValidationErrors | null {
  const from = group.get('fromDate')?.value;
  const to = group.get('toDate')?.value;
  return from && to && from > to ? { dateOrder: true } : null;
}

/**
 * Legacy client-side rule: the secondary driver cannot also be the primary.
 *
 * <p>Legacy did this with a `$watch` that silently cleared the field and flashed "Already allocated
 * as Primary Driver". Reported rather than cleared here — silently discarding what someone just
 * picked reads as the control being broken. The backend rejects it either way.
 */
function distinctDriversValidator(group: AbstractControl): ValidationErrors | null {
  const primary = group.get('driverId')?.value;
  const secondary = group.get('secDriverId')?.value;
  return secondary && primary && secondary === primary ? { sameDriver: true } : null;
}

/**
 * Truck-Driver Mapping — create / edit screen.
 *
 * <p>Five fields in the legacy Add form's order: Truck, Primary Driver, Secondary Driver, From
 * Date, To Date. Only the secondary driver is optional, matching the asterisks in
 * `truckdriverAdd.jsp`.
 *
 * <p>Both driver selects are filled from the one `/drivers` call, as legacy did.
 */
@Component({
  selector: 'app-truck-driver-form',
  imports: [ReactiveFormsModule, Panel],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <form class="mapping-form" [formGroup]="form" (ngSubmit)="save()" novalidate>

      <header class="head">
        <div>
          <h1 class="head__title">Truck-Driver Mapping</h1>
          <p class="head__sub">
            {{ isEdit() ? 'Editing an existing mapping' : 'Adding a new mapping' }}
          </p>
        </div>
      </header>

      @if (loadError(); as message) {
        <p class="load-error" role="alert">{{ message }}</p>
      }

      @if (tripStarted()) {
        <p class="warn-note">
          A trip on this mapping has already started driving. Legacy checked for this before opening
          the edit screen but ignored the answer, so changes were never actually blocked — treat
          edits here as affecting a journey already under way.
        </p>
      }

      @if (isEdit()) {
        <p class="lock-note">
          The primary driver is fixed once a mapping exists, as on the legacy screen. To reassign the
          truck to a different driver, end this mapping and add a new one.
        </p>
      }

      <trms-panel [title]="isEdit() ? 'Edit Mapping' : 'Add Mapping'">
        <div class="sheet">
          <div class="cols">
            <div class="col">
              <div class="row">
                <label for="truckId">Truck<span class="req">*</span></label>
                <div class="ctl">
                  <select id="truckId" formControlName="truckId"
                          [attr.aria-invalid]="invalid('truckId')">
                    <option value="">--Select--</option>
                    @for (option of trucks(); track option.id) {
                      <option [value]="option.id">{{ option.text }}</option>
                    }
                  </select>
                  @if (invalid('truckId')) { <p class="err">Select a truck.</p> }
                </div>
              </div>

              <div class="row">
                <label for="driverId">Primary Driver<span class="req">*</span></label>
                <div class="ctl">
                  <select id="driverId" formControlName="driverId"
                          [attr.aria-invalid]="invalid('driverId')">
                    <option value="">--Select--</option>
                    @for (option of drivers(); track option.id) {
                      <option [value]="option.id">{{ option.id }} — {{ option.text }}</option>
                    }
                  </select>
                  @if (invalid('driverId')) { <p class="err">Select a primary driver.</p> }
                </div>
              </div>

              <div class="row">
                <label for="secDriverId">Secondary Driver</label>
                <div class="ctl">
                  <select id="secDriverId" formControlName="secDriverId"
                          [attr.aria-invalid]="form.hasError('sameDriver')">
                    <option value="">--None--</option>
                    @for (option of drivers(); track option.id) {
                      <option [value]="option.id">{{ option.id }} — {{ option.text }}</option>
                    }
                  </select>
                  @if (form.hasError('sameDriver')) {
                    <p class="err">This driver is already the primary driver.</p>
                  }
                </div>
              </div>
            </div>

            <div class="col">
              <div class="row">
                <label for="fromDate">From Date<span class="req">*</span></label>
                <div class="ctl">
                  <input id="fromDate" type="date" formControlName="fromDate"
                         [attr.aria-invalid]="invalid('fromDate')" />
                  @if (invalid('fromDate')) { <p class="err">From date is required.</p> }
                </div>
              </div>

              <div class="row">
                <label for="toDate">To Date<span class="req">*</span></label>
                <div class="ctl">
                  <input id="toDate" type="date" formControlName="toDate"
                         [attr.aria-invalid]="invalid('toDate') || form.hasError('dateOrder')" />
                  @if (invalid('toDate')) { <p class="err">To date is required.</p> }
                  @if (!invalid('toDate') && form.hasError('dateOrder') && form.get('toDate')?.touched) {
                    <p class="err">To date cannot be before the from date.</p>
                  }
                </div>
              </div>
            </div>
          </div>

          <div class="actions">
            <button type="button" class="btn" (click)="cancel()">Cancel</button>
            <button type="submit" class="btn btn--primary" [disabled]="saving()">
              {{ saving() ? 'Saving…' : isEdit() ? 'Update Mapping' : 'Save Mapping' }}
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

    .warn-note,
    .lock-note {
      margin: 0 0 1rem;
      padding: 0.65rem 0.95rem;
      border: 1px solid var(--trms-border);
      border-radius: var(--trms-radius);
      color: var(--trms-fg);
      font-size: 0.87rem;
      line-height: 1.5;
    }

    .warn-note {
      border-left: 3px solid var(--trms-danger);
      background: var(--trms-danger-soft);
    }

    .lock-note {
      border-left: 3px solid var(--trms-accent);
      background: var(--trms-accent-soft);
    }

    .sheet { padding: 0.2rem; }

    .cols {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 0 2.75rem;
      align-items: start;
    }

    .col {
      display: flex;
      flex-direction: column;
      gap: 0.7rem;
      min-width: 0;
    }

    .row {
      display: grid;
      grid-template-columns: minmax(110px, 190px) minmax(0, 1fr);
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

    .ctl input,
    .ctl select {
      width: 100%;
      padding: 0.42rem 0.55rem;
      font-size: 0.88rem;
    }

    .ctl select { cursor: pointer; }
    .ctl select:disabled { cursor: not-allowed; }

    .ctl :is(input, select)[aria-invalid='true'] {
      border-color: var(--trms-danger);
    }

    .err { margin: 0; font-size: 0.8rem; line-height: 1.4; color: var(--trms-danger); }

    .actions {
      display: flex;
      justify-content: flex-end;
      gap: 0.6rem;
      margin-top: 1.4rem;
      padding-top: 1rem;
      border-top: 1px solid var(--trms-border);
    }

    @media (max-width: 900px) {
      .cols { grid-template-columns: minmax(0, 1fr); gap: 1rem; }
    }

    @media (max-width: 560px) {
      .row { grid-template-columns: minmax(0, 1fr); gap: 0.3rem; }
      .row > label { text-align: left; padding-top: 0; }
      .actions .btn { flex: 1 1 auto; }
    }
  `,
})
export class TruckDriverForm implements OnInit {
  /** Route param — undefined on /master/truck-driver/new. */
  readonly id = input<string>();

  private readonly formBuilder = inject(FormBuilder);
  private readonly truckDriverService = inject(TruckDriverService);
  private readonly notifications = inject(NotificationService);
  private readonly router = inject(Router);

  protected readonly isEdit = computed(() => this.id() !== undefined);
  protected readonly saving = signal(false);
  protected readonly loadError = signal<string | null>(null);
  protected readonly trucks = signal<readonly TruckOption[]>([]);
  protected readonly drivers = signal<readonly DriverOption[]>([]);
  protected readonly tripStarted = signal(false);

  protected readonly form = this.formBuilder.nonNullable.group(
    {
      truckId: ['', Validators.required],
      driverId: ['', Validators.required],
      secDriverId: [''],
      fromDate: ['', Validators.required],
      toDate: ['', Validators.required],
    },
    { validators: [dateOrderValidator, distinctDriversValidator] },
  );

  constructor() {
    this.truckDriverService.trucks().subscribe((options) => this.trucks.set(options));
    this.truckDriverService.drivers().subscribe((options) => this.drivers.set(options));
  }

  /**
   * Loads the record being edited.
   *
   * <p>Not in the constructor: router inputs are bound after construction, so `id()` reads
   * undefined there and the load would be skipped — the screen would open as a blank Add form.
   */
  ngOnInit(): void {
    const raw = this.id();
    if (raw === undefined || raw === '') {
      return;
    }

    const mappingId = Number(raw);
    if (Number.isNaN(mappingId)) {
      this.loadError.set(`"${raw}" is not a valid mapping id.`);
      return;
    }

    // The legacy Add form renders the primary driver select disabled in edit mode. Reproduced
    // here; `getRawValue()` still reads disabled controls, so the value is sent on update.
    this.form.controls.driverId.disable();

    this.truckDriverService.view(mappingId).subscribe({
      next: ({ mapping, tripStarted }) => {
        this.populate(mapping);
        this.tripStarted.set(tripStarted);
      },
      error: (error: unknown) =>
        this.loadError.set(
          error instanceof ApiFailure ? error.message : 'Mapping could not be loaded.',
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
    const detail = this.toDetail();
    const call = this.isEdit()
      ? this.truckDriverService.update(detail)
      : this.truckDriverService.create(detail);

    call.subscribe({
      next: () => {
        this.saving.set(false);
        this.notifications.success(`Mapping ${this.isEdit() ? 'updated' : 'created'}.`);
        void this.router.navigate(['/master/truck-driver']);
      },
      error: (error: unknown) => {
        this.saving.set(false);
        this.notifications.error(
          error instanceof ApiFailure ? error.message : 'The mapping could not be saved.',
        );
      },
    });
  }

  protected cancel(): void {
    void this.router.navigate(['/master/truck-driver']);
  }

  private populate(mapping: TruckDriverDetail): void {
    this.form.patchValue({
      truckId: mapping.truckId === null ? '' : String(mapping.truckId),
      driverId: mapping.driverId ?? '',
      secDriverId: mapping.secDriverId ?? '',
      fromDate: mapping.fromDate ?? '',
      toDate: mapping.toDate ?? '',
    });
  }

  private toDetail(): TruckDriverDetail {
    const v = this.form.getRawValue();
    return {
      truckDriverMappingId: this.id() === undefined ? null : Number(this.id()),
      truckId: v.truckId === '' ? null : Number(v.truckId),
      driverId: v.driverId,
      // '' would mean "a driver whose code is the empty string" to the overlap check — see the
      // note on toRequest() in the service. Null is the only correct value for "none".
      secDriverId: v.secDriverId === '' ? null : v.secDriverId,
      fromDate: v.fromDate,
      toDate: v.toDate,
      truckRegNo: null,
      licensePlate: null,
      driverName: null,
      secDriverName: null,
    };
  }
}
