import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  computed,
  inject,
  input,
  signal,
} from '@angular/core';
import { FormBuilder, ReactiveFormsModule, ValidationErrors, Validators } from '@angular/forms';
import { Router } from '@angular/router';

import { ApiFailure } from '../../../core/http/api.models';
import { NotificationService } from '../../../core/notification/notification.service';
import { Panel } from '../../../shared/ui/panel/panel';
import { Option, TruckTrailerDetail } from './truck-trailer.models';
import { TruckTrailerService } from './truck-trailer.service';

/** Legacy client-side rule: the range must not run backwards. */
function dateOrderValidator(group: import('@angular/forms').AbstractControl): ValidationErrors | null {
  const from = group.get('fromDate')?.value;
  const to = group.get('toDate')?.value;
  return from && to && from > to ? { dateOrder: true } : null;
}

/**
 * Truck-Trailer Mapping — create / edit screen.
 *
 * <p>Same chrome as Truck and Trailer Master: page header, {@link Panel} wrapper, right-aligned
 * labels in a two-column grid. Four fields, matching the legacy Add form exactly: Truck, Trailer,
 * From Date, To Date — all required.
 *
 * <p>Once a mapping has trips planned against it, legacy locked the Truck and Trailer selects and
 * let only the date range change; that lock is reproduced here from the same signal the backend
 * now returns directly (`tripCount`), rather than a second round trip to count them separately.
 */
@Component({
  selector: 'app-truck-trailer-form',
  imports: [ReactiveFormsModule, Panel],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <form class="mapping-form" [formGroup]="form" (ngSubmit)="save()" novalidate>

      <header class="head">
        <div>
          <h1 class="head__title">Truck-Trailer Mapping</h1>
          <p class="head__sub">
            {{ isEdit() ? 'Editing an existing mapping' : 'Adding a new mapping' }}
          </p>
        </div>
      </header>

      @if (loadError(); as message) {
        <p class="load-error" role="alert">{{ message }}</p>
      }

      @if (tripCount() > 0) {
        <p class="lock-note">
          This mapping has {{ tripCount() }} trip{{ tripCount() === 1 ? '' : 's' }} planned against it
          @if (latestTripEta(); as eta) {
            (latest arriving {{ eta }})
          }
          — the truck and trailer cannot be changed, only the date range.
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
                <label for="trailerId">Trailer<span class="req">*</span></label>
                <div class="ctl">
                  <select id="trailerId" formControlName="trailerId"
                          [attr.aria-invalid]="invalid('trailerId')">
                    <option value="">--Select--</option>
                    @for (option of trailers(); track option.id) {
                      <option [value]="option.id">{{ option.text }}</option>
                    }
                  </select>
                  @if (invalid('trailerId')) { <p class="err">Select a trailer.</p> }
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

    .lock-note {
      margin: 0 0 1rem;
      padding: 0.65rem 0.95rem;
      border: 1px solid var(--trms-border);
      border-left: 3px solid var(--trms-accent);
      border-radius: var(--trms-radius);
      background: var(--trms-accent-soft);
      color: var(--trms-fg);
      font-size: 0.87rem;
      line-height: 1.5;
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
export class TruckTrailerForm implements OnInit {
  /** Route param — undefined on /master/truck-trailer/new. */
  readonly id = input<string>();

  private readonly formBuilder = inject(FormBuilder);
  private readonly truckTrailerService = inject(TruckTrailerService);
  private readonly notifications = inject(NotificationService);
  private readonly router = inject(Router);

  protected readonly isEdit = computed(() => this.id() !== undefined);
  protected readonly saving = signal(false);
  protected readonly loadError = signal<string | null>(null);
  protected readonly trucks = signal<readonly Option[]>([]);
  protected readonly trailers = signal<readonly Option[]>([]);
  protected readonly tripCount = signal(0);
  protected readonly latestTripEta = signal<string | null>(null);

  protected readonly form = this.formBuilder.nonNullable.group(
    {
      truckId: ['', Validators.required],
      trailerId: ['', Validators.required],
      fromDate: ['', Validators.required],
      toDate: ['', Validators.required],
    },
    { validators: dateOrderValidator },
  );

  constructor() {
    this.truckTrailerService.trucks().subscribe((options) => this.trucks.set(options));
    this.truckTrailerService.trailers().subscribe((options) => this.trailers.set(options));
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

    this.truckTrailerService.view(mappingId).subscribe({
      next: ({ mapping, tripCount, latestTripEta }) => {
        this.populate(mapping);
        this.tripCount.set(tripCount);
        this.latestTripEta.set(latestTripEta);
        if (tripCount > 0) {
          this.form.controls.truckId.disable();
          this.form.controls.trailerId.disable();
        }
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
      ? this.truckTrailerService.update(detail)
      : this.truckTrailerService.create(detail);

    call.subscribe({
      next: () => {
        this.saving.set(false);
        this.notifications.success(`Mapping ${this.isEdit() ? 'updated' : 'created'}.`);
        void this.router.navigate(['/master/truck-trailer']);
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
    void this.router.navigate(['/master/truck-trailer']);
  }

  private populate(mapping: TruckTrailerDetail): void {
    this.form.patchValue({
      truckId: mapping.truckId === null ? '' : String(mapping.truckId),
      trailerId: mapping.trailerId === null ? '' : String(mapping.trailerId),
      fromDate: mapping.fromDate ?? '',
      toDate: mapping.toDate ?? '',
    });
  }

  private toDetail(): TruckTrailerDetail {
    const v = this.form.getRawValue();
    return {
      truckTrailerMappingId: this.id() === undefined ? null : Number(this.id()),
      truckId: v.truckId === '' ? null : Number(v.truckId),
      trailerId: v.trailerId === '' ? null : Number(v.trailerId),
      fromDate: v.fromDate,
      toDate: v.toDate,
      truckName: null,
      trailerName: null,
    };
  }
}
