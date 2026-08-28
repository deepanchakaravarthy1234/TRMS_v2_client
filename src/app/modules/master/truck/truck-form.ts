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

import { NotificationService } from '../../../core/notification/notification.service';
import { ApiFailure } from '../../../core/http/api.models';
import { Panel } from '../../../shared/ui/panel/panel';
import { TruckDetail, TruckLookups } from './truck.models';
import { TruckService } from './truck.service';

/** Digits only — the numeric-as-text legacy columns still deserve numeric input. */
const NUMERIC = Validators.pattern(/^\d+$/);
const DECIMAL = Validators.pattern(/^\d+(\.\d+)?$/);

/**
 * Truck Master — create / edit screen.
 *
 * <p>Laid out to match the legacy Master &rsaquo; Truck &rsaquo; Add screen: the same two tabs
 * (Truck Details, Contract), the same two-column split with right-aligned labels, and the same
 * field grouping under Additional Properties and Engine Options. Keeping the arrangement means
 * anyone who used the old system can work this one without relearning where things are.
 *
 * <p>The surrounding chrome is taken from the Truck list screen rather than invented here — the
 * same page header and the same {@link Panel} wrapper — so moving between the two reads as one
 * application instead of two.
 *
 * <p>Required fields follow the legacy asterisks exactly — Model, Plate No., Registration No.,
 * Model Year and Fuel Type. Beyond that, validation is stricter than legacy (which accepted
 * anything into its text columns): numeric fields must parse. Uniqueness of the registration number
 * stays a server-side rule enforced by a unique index; this form just surfaces that rejection.
 *
 * <p>Routed with component input binding: `:id` arrives via the `id` input.
 */
@Component({
  selector: 'app-truck-form',
  imports: [ReactiveFormsModule, Panel],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './truck-form.html',
  styleUrl: './truck-form.scss',
})
export class TruckForm implements OnInit {
  /** Route param — undefined on /master/truck/new. */
  readonly id = input<string>();

  private readonly formBuilder = inject(FormBuilder);
  private readonly truckService = inject(TruckService);
  private readonly notifications = inject(NotificationService);
  private readonly router = inject(Router);

  protected readonly isEdit = computed(() => this.id() !== undefined);
  protected readonly saving = signal(false);
  protected readonly loadError = signal<string | null>(null);
  protected readonly lookups = signal<TruckLookups>({
    drivers: [], fuelTypes: [], vendors: [], companies: [],
  });

  /**
   * Which tab is showing. The legacy screen splits this record across Truck Details and Contract,
   * so the same split is kept rather than one long scroll.
   */
  protected readonly activeTab = signal<'details' | 'contract'>('details');

  protected readonly form = this.formBuilder.nonNullable.group({
    // identity
    company: [''],
    model: ['', [Validators.required, Validators.maxLength(60)]],
    licensePlate: ['', [Validators.required, Validators.maxLength(20)]],
    truckRegNo: ['', [Validators.required, Validators.maxLength(30)]],
    tag: ['', Validators.maxLength(30)],
    chassisNo: ['', Validators.maxLength(40)],
    truckAvgSpeed: ['', DECIMAL],
    isActive: [true],

    // value
    modelYear: ['', [Validators.required, NUMERIC, Validators.minLength(4), Validators.maxLength(4)]],
    lastOdometer: ['', DECIMAL],
    catalogValue: ['', DECIMAL],
    residualValue: ['', DECIMAL],

    // additional properties
    seatsNo: ['', NUMERIC],
    doors: ['', NUMERIC],
    color: ['', Validators.maxLength(30)],
    currentDriverEmpId: [''],

    // engine options
    transmission: [''],
    fuelType: ['', Validators.required],
    horsepower: ['', NUMERIC],
    horsepowerTaxation: ['', NUMERIC],
    power: ['', Validators.maxLength(20)],
    emissions: ['', Validators.maxLength(20)],
  });

  protected readonly contractForm = this.formBuilder.nonNullable.group({
    type: [''],
    odometerAtCreation: ['', DECIMAL],
    invoiceDate: [''],
    handoverDate: [''],
    contractor: ['', Validators.maxLength(60)],
    contractRef: ['', Validators.maxLength(40)],
    vendor: [''],
  });

  constructor() {
    this.truckService.lookups().subscribe((l) => this.lookups.set(l));
  }

  /**
   * Loads the record being edited.
   *
   * <p>This must not run in the constructor. Router inputs are bound after the component is
   * constructed, so `id()` reads undefined there — the load was skipped and Edit silently opened
   * an empty Add form, which is exactly what it looked like from the outside.
   */
  ngOnInit(): void {
    const raw = this.id();
    if (raw === undefined || raw === '') {
      return;
    }

    const truckId = Number(raw);
    if (Number.isNaN(truckId)) {
      this.loadError.set(`"${raw}" is not a valid truck id.`);
      return;
    }

    this.truckService.byId(truckId).subscribe({
      next: (truck) => this.populate(truck),
      error: (error: unknown) =>
        this.loadError.set(
          error instanceof ApiFailure ? error.message : 'Truck could not be loaded.',
        ),
    });
  }

  protected invalid(name: keyof typeof this.form.controls): boolean {
    const control = this.form.controls[name];
    return control.invalid && (control.touched || control.dirty);
  }

  protected contractInvalid(name: keyof typeof this.contractForm.controls): boolean {
    const control = this.contractForm.controls[name];
    return control.invalid && (control.touched || control.dirty);
  }

  /**
   * Legacy wrote a `truck_contract` row only when the tab had been filled in, and the same rule
   * applies here — otherwise every truck would get an empty contract row it never asked for.
   */
  protected hasContract(): boolean {
    return Object.values(this.contractForm.getRawValue()).some((v) => v !== '' && v !== null);
  }

  protected save(): void {
    if (this.saving()) {
      return;
    }

    const contractBad = this.hasContract() && this.contractForm.invalid;
    if (this.form.invalid || contractBad) {
      this.form.markAllAsTouched();
      this.contractForm.markAllAsTouched();
      // Switch to whichever tab actually holds the problem: an error message pointing at fields
      // hidden on the other tab reads as the form being broken.
      this.activeTab.set(this.form.invalid ? 'details' : 'contract');
      this.notifications.error('Fix the highlighted fields before saving.');
      return;
    }

    this.saving.set(true);
    const detail = this.toDetail();
    const call = this.isEdit()
      ? this.truckService.update(detail)
      : this.truckService.create(detail);

    call.subscribe({
      next: (saved) => {
        this.saving.set(false);
        this.notifications.success(
          `Truck ${saved.licensePlate} ${this.isEdit() ? 'updated' : 'created'}.`,
        );
        void this.router.navigate(['/master/truck']);
      },
      error: (error: unknown) => {
        this.saving.set(false);
        this.notifications.error(
          error instanceof ApiFailure ? error.message : 'The truck could not be saved.',
        );
      },
    });
  }

  protected cancel(): void {
    void this.router.navigate(['/master/truck']);
  }

  /**
   * Fills the form from a loaded truck.
   *
   * <p>Every value goes through {@link text} or {@link num}. Most `truck_master` columns are
   * nullable and plenty of real rows are null — tag, colour, emissions, power and the whole value
   * block are empty on most of the fleet. Patching a null into these non-nullable string controls
   * leaves the control holding null, and `toDetail()` then calls `.trim()` on it and throws, so
   * the record would load fine and blow up on Update.
   */
  private populate(truck: TruckDetail): void {
    const text = (v: string | null | undefined): string => v ?? '';
    const num = (v: number | string | null | undefined): string =>
      v === null || v === undefined ? '' : String(v);

    this.form.patchValue({
      company: text(truck.company),
      model: text(truck.model),
      licensePlate: text(truck.licensePlate),
      truckRegNo: text(truck.truckRegNo),
      tag: text(truck.tag),
      chassisNo: text(truck.chassisNo),
      truckAvgSpeed: num(truck.truckAvgSpeed),
      isActive: truck.isActive ?? true,
      modelYear: text(truck.modelYear),
      lastOdometer: text(truck.lastOdometer),
      catalogValue: text(truck.catalogValue),
      residualValue: text(truck.residualValue),
      seatsNo: text(truck.seatsNo),
      doors: text(truck.doors),
      color: text(truck.color),
      currentDriverEmpId: text(truck.currentDriverEmpId),
      transmission: text(truck.transmission),
      fuelType: num(truck.fuelType),
      horsepower: text(truck.horsepower),
      horsepowerTaxation: text(truck.horsepowerTaxation),
      power: text(truck.power),
      emissions: text(truck.emissions),
    });

    if (truck.contract) {
      const c = truck.contract;
      this.contractForm.patchValue({
        type: text(c.type),
        odometerAtCreation: text(c.odometerAtCreation),
        invoiceDate: text(c.invoiceDate),
        handoverDate: text(c.handoverDate),
        contractor: text(c.contractor),
        contractRef: text(c.contractRef),
        vendor: text(c.vendor),
      });
    }
  }

  private toDetail(): TruckDetail {
    const v = this.form.getRawValue();
    // Trimmed through a null guard rather than v.x.trim(). The controls are typed non-nullable,
    // but patchValue does not enforce that, so a null arriving from the API would otherwise
    // throw here — at save time, after the user has filled the form in.
    const t = (s: string | null | undefined): string => (s ?? '').trim();

    return {
      truckId: this.id() === undefined ? null : Number(this.id()),
      licensePlate: t(v.licensePlate),
      truckRegNo: t(v.truckRegNo),
      model: t(v.model),
      modelYear: t(v.modelYear),
      chassisNo: t(v.chassisNo),
      tag: t(v.tag),
      company: t(v.company),
      seatsNo: t(v.seatsNo),
      doors: t(v.doors),
      color: t(v.color),
      transmission: t(v.transmission),
      fuelType: t(v.fuelType) === '' ? null : Number(v.fuelType),
      emissions: t(v.emissions),
      horsepower: t(v.horsepower),
      horsepowerTaxation: t(v.horsepowerTaxation),
      power: t(v.power),
      truckAvgSpeed: t(v.truckAvgSpeed) === '' ? null : Number(v.truckAvgSpeed),
      lastOdometer: t(v.lastOdometer),
      catalogValue: t(v.catalogValue),
      residualValue: t(v.residualValue),
      currentDriverEmpId: t(v.currentDriverEmpId) || null,
      currentDriverName: null,
      isActive: v.isActive ?? true,
      contract: this.hasContract() ? this.contractForm.getRawValue() : null,
    };
  }
}
