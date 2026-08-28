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
import { HeaderFields, TyreService } from './tyre.service';
import { Option, REPAIR_TYPES, TyreDetail, TyreDetailRow, emptyTyreDetailRow } from './tyre.models';

const DECIMAL = Validators.pattern(/^\d+(\.\d+)?$/);

type Tab = 'details' | 'repairs';

/**
 * Tyre Master — create / edit screen.
 *
 * <p>Two tabs, matching legacy's Tyre Details / Repair Details split. Only the first tab creates
 * the header row; Repair Details is disabled until that id exists — the same precondition
 * {@code GuidelineForm} uses for its own child tabs, since {@code tyre_detail} rows are keyed on
 * {@code tyre_id}.
 *
 * <p>Repair Details is a repeatable row grid (add/edit/delete a repair), each row saving
 * independently against its own endpoint — matching the MRG weight-band pattern in
 * {@code GuidelineForm}, the first place a `FormArray` was introduced in this codebase.
 */
@Component({
  selector: 'app-tyre-form',
  imports: [ReactiveFormsModule, Panel],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './tyre-form.html',
  styleUrl: './tyre-form.scss',
})
export class TyreForm implements OnInit {
  /** Route param — undefined on /master/tyre/new. */
  readonly id = input<string>();

  private readonly formBuilder = inject(FormBuilder);
  private readonly tyreService = inject(TyreService);
  private readonly notifications = inject(NotificationService);
  private readonly router = inject(Router);

  protected readonly isEdit = computed(() => this.id() !== undefined);
  protected readonly loadError = signal<string | null>(null);

  protected readonly vendors = signal<readonly Option[]>([]);
  protected readonly repairTypes = REPAIR_TYPES;

  /** Set once the header exists — loaded, or returned by the first save on a new record. */
  protected readonly tyreId = signal<number | null>(null);
  protected readonly hasHeader = computed(() => this.tyreId() !== null);

  protected readonly activeTab = signal<Tab>('details');
  protected readonly savingHeader = signal(false);

  protected readonly headerForm = this.formBuilder.nonNullable.group({
    tyreNo: ['', [Validators.required, Validators.maxLength(30)]],
    guarantee: ['N' as 'Y' | 'N', Validators.required],
    guaranteeTill: [''],
    deliveryDate: ['', Validators.required],
    cost: ['', [Validators.required, DECIMAL]],
    vendorCode: ['', Validators.required],
  });

  /** Repair Details rows — the first `FormArray` in this codebase (see `GuidelineForm.mrgBands`). */
  protected readonly repairDetails = new FormArray<FormGroup>([]);
  protected readonly savingDetailIndex = signal<number | null>(null);
  protected readonly deletingDetailIndex = signal<number | null>(null);

  constructor() {
    this.tyreService.vendors().subscribe((rows) => this.vendors.set(rows));
  }

  ngOnInit(): void {
    const raw = this.id();
    if (raw === undefined || raw === '') {
      return;
    }

    const tyreId = Number(raw);
    if (Number.isNaN(tyreId)) {
      this.loadError.set(`"${raw}" is not a valid tyre id.`);
      return;
    }

    this.tyreService.byId(tyreId).subscribe({
      next: (detail) => this.populate(tyreId, detail),
      error: (error: unknown) =>
        this.loadError.set(error instanceof ApiFailure ? error.message : 'Tyre could not be loaded.'),
    });
  }

  protected invalid(name: keyof typeof this.headerForm.controls): boolean {
    const control = this.headerForm.controls[name];
    return control.invalid && (control.touched || control.dirty);
  }

  protected get guaranteeYes(): boolean {
    return this.headerForm.getRawValue().guarantee === 'Y';
  }

  /** Guarantee Till only matters when guarantee is "Y" — legacy blanks it client-side otherwise. */
  protected onGuaranteeChange(): void {
    if (!this.guaranteeYes) {
      this.headerForm.patchValue({ guaranteeTill: '' });
    }
  }

  protected detailInvalid(index: number, name: string): boolean {
    const control = this.repairDetails.at(index).get(name);
    return !!control && control.invalid && (control.touched || control.dirty);
  }

  /* -------------------------------------------------------------------- header */

  protected saveHeader(): void {
    if (this.savingHeader()) {
      return;
    }
    if (this.headerForm.invalid || (this.guaranteeYes && !this.headerForm.getRawValue().guaranteeTill)) {
      this.headerForm.markAllAsTouched();
      this.notifications.error('Fix the highlighted fields before saving.');
      return;
    }

    const v = this.headerForm.getRawValue();
    const header: HeaderFields = {
      tyreNo: v.tyreNo.trim(),
      guarantee: v.guarantee,
      guaranteeTill: v.guarantee === 'Y' ? v.guaranteeTill : null,
      deliveryDate: v.deliveryDate,
      cost: v.cost,
      vendorCode: v.vendorCode,
    };

    this.savingHeader.set(true);
    const existingId = this.tyreId();
    const call = existingId === null
      ? this.tyreService.create(header)
      : this.tyreService.update(existingId, header);

    call.subscribe({
      next: (saved) => {
        this.savingHeader.set(false);
        this.notifications.success(`Tyre ${existingId === null ? 'created' : 'updated'}.`);
        if (existingId === null) {
          this.tyreId.set(saved.tyreId);
          void this.router.navigate(['/master/tyre', saved.tyreId, 'edit'], { replaceUrl: true });
        }
      },
      error: (error: unknown) => {
        this.savingHeader.set(false);
        this.notifications.error(
          error instanceof ApiFailure ? error.message : 'The tyre could not be saved.',
        );
      },
    });
  }

  protected cancel(): void {
    void this.router.navigate(['/master/tyre']);
  }

  /* ----------------------------------------------------------- repair details */

  protected addDetailRow(): void {
    this.repairDetails.push(this.buildDetailGroup(emptyTyreDetailRow()));
  }

  protected saveDetailRow(index: number): void {
    const tyreId = this.tyreId();
    const group = this.repairDetails.at(index);
    if (tyreId === null || this.savingDetailIndex() !== null) {
      return;
    }
    if (group.invalid) {
      group.markAllAsTouched();
      this.notifications.error('Fix the highlighted fields before saving this row.');
      return;
    }

    const row = this.toDetailRow(group);
    this.savingDetailIndex.set(index);
    const call = row.tyreDetailId === null
      ? this.tyreService.addDetail(tyreId, row)
      : this.tyreService.updateDetail(tyreId, row);

    call.subscribe({
      next: (saved) => {
        this.savingDetailIndex.set(null);
        group.patchValue({ tyreDetailId: saved.tyreDetailId });
        this.notifications.success('Repair detail saved.');
      },
      error: (error: unknown) => {
        this.savingDetailIndex.set(null);
        this.notifications.error(
          error instanceof ApiFailure ? error.message : 'The repair detail could not be saved.',
        );
      },
    });
  }

  protected deleteDetailRow(index: number): void {
    const tyreId = this.tyreId();
    const group = this.repairDetails.at(index);
    const tyreDetailId = group.getRawValue().tyreDetailId as number | null;

    if (tyreDetailId === null || tyreId === null) {
      this.repairDetails.removeAt(index);
      return;
    }

    this.deletingDetailIndex.set(index);
    this.tyreService.deleteDetail(tyreId, tyreDetailId).subscribe({
      next: () => {
        this.deletingDetailIndex.set(null);
        this.repairDetails.removeAt(index);
        this.notifications.success('Repair detail deleted.');
      },
      error: (error: unknown) => {
        this.deletingDetailIndex.set(null);
        this.notifications.error(
          error instanceof ApiFailure ? error.message : 'The repair detail could not be deleted.',
        );
      },
    });
  }

  /* ---------------------------------------------------------------------- load */

  private populate(tyreId: number, detail: TyreDetail): void {
    this.tyreId.set(tyreId);

    this.headerForm.patchValue({
      tyreNo: detail.tyreNo,
      guarantee: detail.guarantee,
      guaranteeTill: detail.guaranteeTill ?? '',
      deliveryDate: detail.deliveryDate ?? '',
      cost: detail.cost,
      vendorCode: detail.vendorCode,
    });

    this.repairDetails.clear();
    detail.details.forEach((row) => this.repairDetails.push(this.buildDetailGroup(row)));
  }

  private buildDetailGroup(row: TyreDetailRow): FormGroup {
    return this.formBuilder.nonNullable.group({
      tyreDetailId: this.formBuilder.control<number | null>(row.tyreDetailId),
      repairDate: [row.repairDate, Validators.required],
      repairType: [row.repairType, Validators.required],
      repairCost: [row.repairCost, [Validators.required, DECIMAL]],
    });
  }

  private toDetailRow(group: FormGroup): TyreDetailRow {
    const v = group.getRawValue();
    return {
      tyreDetailId: v.tyreDetailId,
      tyreId: this.tyreId(),
      repairDate: v.repairDate,
      repairType: v.repairType,
      repairCost: v.repairCost,
    };
  }
}
