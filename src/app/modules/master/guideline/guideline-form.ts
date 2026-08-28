import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  computed,
  inject,
  input,
  signal,
} from '@angular/core';
import { FormArray, FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';

import { ApiFailure } from '../../../core/http/api.models';
import { NotificationService } from '../../../core/notification/notification.service';
import { Panel } from '../../../shared/ui/panel/panel';
import { DriverOption } from '../truck-driver/truck-driver.models';
import { TruckDriverService } from '../truck-driver/truck-driver.service';
import {
  CUSTOMER_CATEGORIES,
  GuidelineDetail,
  MrgWeightBand,
  Option,
  emptyMrgBand,
} from './guideline.models';
import { GuidelineService } from './guideline.service';

const NUMERIC = Validators.pattern(/^\d+$/);
const DECIMAL = Validators.pattern(/^\d+(\.\d+)?$/);

type Tab = 'header' | 'fuel' | 'mileage' | 'mrg' | 'roadUser';

/**
 * Guideline Values — create / edit screen.
 *
 * <p>A 5-tab wizard, matching legacy's Guideline Values / Fuel Consumption / Mileage / MRG / Road
 * User split. The flat "Minimum Rate" tab legacy also had is not reproduced — confirmed dead there,
 * superseded by MRG. See `GuidelineQueryUtil` on the backend for both.
 *
 * <p>Only the first tab creates the header row; the other four write child rows keyed on its id, so
 * they are disabled until that id exists — saving the header first is a real precondition here, not
 * just a UI nicety, the same way Truck's Contract tab is optional but Truck itself is not.
 *
 * <p>Each tab saves independently against its own endpoint, matching legacy's own per-tab
 * Save/Update actions, rather than one combined submit — the MRG weight-band list in particular is
 * its own row-level CRUD (add/edit/delete a band), not a single form post.
 */
@Component({
  selector: 'app-guideline-form',
  imports: [ReactiveFormsModule, Panel],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './guideline-form.html',
  styleUrl: './guideline-form.scss',
})
export class GuidelineForm implements OnInit {
  /** Route param — undefined on /master/guideline/new. */
  readonly id = input<string>();

  private readonly formBuilder = inject(FormBuilder);
  private readonly guidelineService = inject(GuidelineService);
  private readonly truckDriverService = inject(TruckDriverService);
  private readonly notifications = inject(NotificationService);
  private readonly router = inject(Router);

  protected readonly isEdit = computed(() => this.id() !== undefined);
  protected readonly loadError = signal<string | null>(null);

  protected readonly locations = signal<readonly Option[]>([]);
  protected readonly drivers = signal<readonly DriverOption[]>([]);
  protected readonly customerCategories = CUSTOMER_CATEGORIES;

  /**
   * Set once the header exists — either loaded from an existing record, or returned by the first
   * save on a new one. The other four tabs gate on this, not on {@link isEdit}, since a brand new
   * record becomes editable the moment its header is saved, without a route change.
   */
  protected readonly guidelineValuesId = signal<number | null>(null);
  protected readonly hasHeader = computed(() => this.guidelineValuesId() !== null);

  protected readonly activeTab = signal<Tab>('header');

  protected readonly savingHeader = signal(false);
  protected readonly savingFuel = signal(false);
  protected readonly savingRoadUser = signal(false);
  protected readonly savingMileage = signal(false);

  protected readonly headerForm = this.formBuilder.nonNullable.group({
    fromLocation: ['', Validators.required],
    toLocation: ['', Validators.required],
    breakevenRate: ['', [Validators.required, DECIMAL]],
    breakevenMielage: ['', [Validators.required, DECIMAL]],
    breakevenNoOfDays: ['', [Validators.required, NUMERIC]],
  });

  protected readonly fuelForm = this.formBuilder.nonNullable.group({
    unit: ['', [Validators.required, DECIMAL]],
  });

  protected readonly roadUserForm = this.formBuilder.nonNullable.group({
    roadUserCost: ['', [Validators.required, DECIMAL]],
  });

  protected readonly mileageForm = this.formBuilder.nonNullable.group({
    cost: ['', [Validators.required, DECIMAL]],
  });

  /** Which driver ids are checked in the Mileage tab's list. */
  protected readonly selectedDriverIds = signal<ReadonlySet<string>>(new Set());

  /** MRG weight bands — the first `FormArray` in this codebase; one group per band row. */
  protected readonly mrgBands = new FormArray<FormGroup>([]);
  protected readonly expandedBandIndex = signal<number | null>(null);
  protected readonly savingBandIndex = signal<number | null>(null);
  protected readonly deletingBandIndex = signal<number | null>(null);

  constructor() {
    this.guidelineService.locations().subscribe((rows) => this.locations.set(rows));
    this.truckDriverService.drivers().subscribe((rows) => this.drivers.set(rows));
  }

  ngOnInit(): void {
    const raw = this.id();
    if (raw === undefined || raw === '') {
      return;
    }

    const guidelineValuesId = Number(raw);
    if (Number.isNaN(guidelineValuesId)) {
      this.loadError.set(`"${raw}" is not a valid guideline value id.`);
      return;
    }

    this.guidelineService.byId(guidelineValuesId).subscribe({
      next: (detail) => this.populate(guidelineValuesId, detail),
      error: (error: unknown) =>
        this.loadError.set(
          error instanceof ApiFailure ? error.message : 'Guideline value could not be loaded.',
        ),
    });
  }

  protected invalid(form: 'header' | 'fuel' | 'roadUser' | 'mileage', name: string): boolean {
    const group: FormGroup =
      form === 'header' ? this.headerForm
      : form === 'fuel' ? this.fuelForm
      : form === 'roadUser' ? this.roadUserForm
      : this.mileageForm;
    const control = group.get(name);
    return !!control && control.invalid && (control.touched || control.dirty);
  }

  protected bandInvalid(index: number, name: string): boolean {
    const control = this.mrgBands.at(index).get(name);
    return !!control && control.invalid && (control.touched || control.dirty);
  }

  /* -------------------------------------------------------------------- header */

  protected saveHeader(): void {
    if (this.savingHeader() || this.headerForm.invalid) {
      this.headerForm.markAllAsTouched();
      if (this.headerForm.invalid) {
        this.notifications.error('Fix the highlighted fields before saving.');
        return;
      }
    }

    const v = this.headerForm.getRawValue();
    const header = {
      fromLocation: Number(v.fromLocation),
      toLocation: Number(v.toLocation),
      breakevenRate: Number(v.breakevenRate),
      breakevenMielage: Number(v.breakevenMielage),
      breakevenNoOfDays: Number(v.breakevenNoOfDays),
    };

    this.savingHeader.set(true);
    const existingId = this.guidelineValuesId();
    const call = existingId === null
      ? this.guidelineService.create(header)
      : this.guidelineService.update(existingId, header);

    call.subscribe({
      next: (saved) => {
        this.savingHeader.set(false);
        this.notifications.success(`Guideline value ${existingId === null ? 'created' : 'updated'}.`);
        if (existingId === null) {
          this.guidelineValuesId.set(saved.guidelineValuesId);
          void this.router.navigate(['/master/guideline', saved.guidelineValuesId, 'edit'],
            { replaceUrl: true });
        }
      },
      error: (error: unknown) => {
        this.savingHeader.set(false);
        this.notifications.error(
          error instanceof ApiFailure ? error.message : 'The guideline value could not be saved.',
        );
      },
    });
  }

  /* ---------------------------------------------------------------------- fuel */

  protected saveFuel(): void {
    const id = this.guidelineValuesId();
    if (id === null || this.savingFuel() || this.fuelForm.invalid) {
      this.fuelForm.markAllAsTouched();
      return;
    }

    this.savingFuel.set(true);
    this.guidelineService.saveFuel(id, { guidelineValuesFuelId: null, unit: Number(this.fuelForm.getRawValue().unit) })
      .subscribe({
        next: () => {
          this.savingFuel.set(false);
          this.notifications.success('Fuel consumption saved.');
        },
        error: (error: unknown) => {
          this.savingFuel.set(false);
          this.notifications.error(
            error instanceof ApiFailure ? error.message : 'Fuel consumption could not be saved.',
          );
        },
      });
  }

  /* ------------------------------------------------------------------ road user */

  protected saveRoadUser(): void {
    const id = this.guidelineValuesId();
    if (id === null || this.savingRoadUser() || this.roadUserForm.invalid) {
      this.roadUserForm.markAllAsTouched();
      return;
    }

    this.savingRoadUser.set(true);
    this.guidelineService
      .saveRoadUser(id, {
        guidelineValuesRoadUserId: null,
        roadUserCost: Number(this.roadUserForm.getRawValue().roadUserCost),
      })
      .subscribe({
        next: () => {
          this.savingRoadUser.set(false);
          this.notifications.success('Road user cost saved.');
        },
        error: (error: unknown) => {
          this.savingRoadUser.set(false);
          this.notifications.error(
            error instanceof ApiFailure ? error.message : 'Road user cost could not be saved.',
          );
        },
      });
  }

  /* -------------------------------------------------------------------- mileage */

  protected driverChecked(driverId: string): boolean {
    return this.selectedDriverIds().has(driverId);
  }

  protected toggleDriver(driverId: string): void {
    const next = new Set(this.selectedDriverIds());
    if (next.has(driverId)) {
      next.delete(driverId);
    } else {
      next.add(driverId);
    }
    this.selectedDriverIds.set(next);
  }

  protected saveMileage(): void {
    const id = this.guidelineValuesId();
    if (id === null || this.savingMileage() || this.mileageForm.invalid) {
      this.mileageForm.markAllAsTouched();
      return;
    }
    if (this.selectedDriverIds().size === 0) {
      this.notifications.error('Select at least one driver.');
      return;
    }

    this.savingMileage.set(true);
    const cost = Number(this.mileageForm.getRawValue().cost);
    this.guidelineService.saveMileage(id, [...this.selectedDriverIds()], cost).subscribe({
      next: () => {
        this.savingMileage.set(false);
        this.notifications.success('Mileage saved.');
      },
      error: (error: unknown) => {
        this.savingMileage.set(false);
        this.notifications.error(error instanceof ApiFailure ? error.message : 'Mileage could not be saved.');
      },
    });
  }

  /* ----------------------------------------------------------------------- MRG */

  protected addBandRow(): void {
    const group = this.buildBandGroup(emptyMrgBand());
    this.mrgBands.push(group);
    this.expandedBandIndex.set(this.mrgBands.length - 1);
  }

  protected toggleExpanded(index: number): void {
    this.expandedBandIndex.set(this.expandedBandIndex() === index ? null : index);
  }

  /** Legacy's `validate3`: all fields required (form validators cover that), to >= from. */
  private bandOrderingError(group: FormGroup): string | null {
    const v = group.getRawValue();
    if (v.toWeight !== '' && v.fromWeight !== '' && Number(v.toWeight) < Number(v.fromWeight)) {
      return 'To Weight must be greater than or equal to From Weight.';
    }
    if (v.toDate && v.fromDate && v.toDate < v.fromDate) {
      return 'To Date must be on or after From Date.';
    }
    return null;
  }

  protected saveBandRow(index: number): void {
    const guidelineValuesId = this.guidelineValuesId();
    const group = this.mrgBands.at(index);
    if (guidelineValuesId === null || this.savingBandIndex() !== null) {
      return;
    }
    if (group.invalid) {
      group.markAllAsTouched();
      this.notifications.error('Fix the highlighted fields before saving this band.');
      return;
    }
    const orderingError = this.bandOrderingError(group);
    if (orderingError) {
      this.notifications.error(orderingError);
      return;
    }

    const band = this.toBand(group);
    this.savingBandIndex.set(index);
    const call = band.mrgWeightId === null
      ? this.guidelineService.addMrgBand(guidelineValuesId, band)
      : this.guidelineService.updateMrgBand(guidelineValuesId, band);

    call.subscribe({
      next: (saved) => {
        this.savingBandIndex.set(null);
        group.patchValue({ mrgWeightId: saved.mrgWeightId });
        this.notifications.success('Weight band saved.');
      },
      error: (error: unknown) => {
        this.savingBandIndex.set(null);
        this.notifications.error(
          error instanceof ApiFailure ? error.message : 'The weight band could not be saved.',
        );
      },
    });
  }

  protected deleteBandRow(index: number): void {
    const guidelineValuesId = this.guidelineValuesId();
    const group = this.mrgBands.at(index);
    const mrgWeightId = group.getRawValue().mrgWeightId as number | null;

    // Never persisted — just drop it from the array.
    if (mrgWeightId === null || guidelineValuesId === null) {
      this.mrgBands.removeAt(index);
      this.expandedBandIndex.set(null);
      return;
    }

    this.deletingBandIndex.set(index);
    this.guidelineService.deleteMrgBand(guidelineValuesId, mrgWeightId).subscribe({
      next: () => {
        this.deletingBandIndex.set(null);
        this.mrgBands.removeAt(index);
        this.expandedBandIndex.set(null);
        this.notifications.success('Weight band deleted.');
      },
      error: (error: unknown) => {
        this.deletingBandIndex.set(null);
        this.notifications.error(
          error instanceof ApiFailure ? error.message : 'The weight band could not be deleted.',
        );
      },
    });
  }

  protected cancel(): void {
    void this.router.navigate(['/master/guideline']);
  }

  /* ---------------------------------------------------------------------- load */

  private populate(guidelineValuesId: number, detail: GuidelineDetail): void {
    this.guidelineValuesId.set(guidelineValuesId);

    const num = (v: number | null): string => (v === null ? '' : String(v));

    this.headerForm.patchValue({
      fromLocation: num(detail.fromLocation),
      toLocation: num(detail.toLocation),
      breakevenRate: num(detail.breakevenRate),
      breakevenMielage: num(detail.breakevenMielage),
      breakevenNoOfDays: num(detail.breakevenNoOfDays),
    });

    if (detail.fuel) {
      this.fuelForm.patchValue({ unit: num(detail.fuel.unit) });
    }
    if (detail.roadUser) {
      this.roadUserForm.patchValue({ roadUserCost: num(detail.roadUser.roadUserCost) });
    }

    this.selectedDriverIds.set(new Set(detail.mileage.map((m) => m.driverId)));
    if (detail.mileage.length > 0) {
      this.mileageForm.patchValue({ cost: num(detail.mileage[0].cost) });
    }

    this.mrgBands.clear();
    detail.mrgBands.forEach((band) => this.mrgBands.push(this.buildBandGroup(band)));
  }

  private buildBandGroup(band: MrgWeightBand): FormGroup {
    const num = (v: number | null): string => (v === null ? '' : String(v));
    return this.formBuilder.nonNullable.group({
      mrgWeightId: this.formBuilder.control<number | null>(band.mrgWeightId),
      custType: [band.custType, Validators.required],
      fromWeight: [band.fromWeight, [Validators.required, NUMERIC]],
      toWeight: [band.toWeight, [Validators.required, NUMERIC]],
      fromDate: [band.fromDate, Validators.required],
      toDate: [band.toDate, Validators.required],
      m20FloorRate: [num(band.m20FloorRate), [Validators.required, DECIMAL]],
      m20CeilRate: [num(band.m20CeilRate), [Validators.required, DECIMAL]],
      m40FloorRate: [num(band.m40FloorRate), [Validators.required, DECIMAL]],
      m40CeilRate: [num(band.m40CeilRate), [Validators.required, DECIMAL]],
      m45FloorRate: [num(band.m45FloorRate), [Validators.required, DECIMAL]],
      m45CeilRate: [num(band.m45CeilRate), [Validators.required, DECIMAL]],
      d20FloorRate: [num(band.d20FloorRate), [Validators.required, DECIMAL]],
      d20CeilRate: [num(band.d20CeilRate), [Validators.required, DECIMAL]],
      d40FloorRate: [num(band.d40FloorRate), [Validators.required, DECIMAL]],
      d40CeilRate: [num(band.d40CeilRate), [Validators.required, DECIMAL]],
      d45FloorRate: [num(band.d45FloorRate), [Validators.required, DECIMAL]],
      d45CeilRate: [num(band.d45CeilRate), [Validators.required, DECIMAL]],
    });
  }

  private toBand(group: FormGroup): MrgWeightBand {
    const v = group.getRawValue();
    const n = (s: string): number | null => (s === '' ? null : Number(s));
    return {
      mrgWeightId: v.mrgWeightId,
      custType: v.custType,
      fromDate: v.fromDate,
      toDate: v.toDate,
      fromWeight: v.fromWeight,
      toWeight: v.toWeight,
      m20FloorRate: n(v.m20FloorRate),
      m20CeilRate: n(v.m20CeilRate),
      m40FloorRate: n(v.m40FloorRate),
      m40CeilRate: n(v.m40CeilRate),
      m45FloorRate: n(v.m45FloorRate),
      m45CeilRate: n(v.m45CeilRate),
      d20FloorRate: n(v.d20FloorRate),
      d20CeilRate: n(v.d20CeilRate),
      d40FloorRate: n(v.d40FloorRate),
      d40CeilRate: n(v.d40CeilRate),
      d45FloorRate: n(v.d45FloorRate),
      d45CeilRate: n(v.d45CeilRate),
    };
  }
}
