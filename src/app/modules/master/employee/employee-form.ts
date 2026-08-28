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
import { EmployeeDetail, Option } from './employee.models';
import { EmployeeService } from './employee.service';

/**
 * Employee Master — create / edit screen (core profile).
 *
 * <p>Laid out as one continuous two-column form, matching the legacy Add/Edit screen's own
 * arrangement field-for-field — identity and personal details on the left, organization and
 * employment details on the right — rather than the grouped sub-panels used on this app's other
 * Master forms. The colours are this app's own tokens throughout; only the layout is legacy's.
 *
 * <p>Legacy's screen also carries a Personal Info / Address / Family / Education / Experience /
 * Rule / Personal Details / Nomination / Merits / Physical / Emergency / Reference / Documents /
 * History tab strip. None of those are built here — each is backed by its own child table and is
 * an additive module later, not a rework of this screen. Also not built: Upload Photo (needs real
 * file storage, not a form field) and the Report To Branch/Department/Authority/Designation
 * fields, which need a self-join back onto this table that was removed as a deliberate
 * performance fix — see the backend's {@code EmployeeQueryUtil} for why.
 *
 * <p>Required fields match legacy's own asterisks: first name, DOB, DOJ, email, mobile, branch,
 * department, designation, grade, employee type — plus password on Add only.
 */
@Component({
  selector: 'app-employee-form',
  imports: [ReactiveFormsModule, Panel],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <form class="employee-form" [formGroup]="form" (ngSubmit)="save()" novalidate>

      <header class="head">
        <div>
          <h1 class="head__title">Employee Master</h1>
          <p class="head__sub">
            {{ isEdit() ? 'Editing an existing employee' : 'Adding a new employee' }}
          </p>
        </div>
      </header>

      @if (loadError(); as message) {
        <p class="load-error" role="alert">{{ message }}</p>
      }

      <trms-panel [title]="isEdit() ? 'Edit Employee' : 'Add Employee'">
        <div class="sheet">
          <div class="cols">

            <!-- ---------------------------------------------------- left column -->
            <div class="col">
              <div class="row">
                <label for="empId">Employee ID</label>
                <div class="ctl">
                  <input id="empId" class="mono" [value]="empId() ?? 'Generated on save'" disabled />
                </div>
              </div>

              <div class="row">
                <label for="password">Password{{ isEdit() ? '' : '*' }}</label>
                <div class="ctl">
                  <input id="password" type="password" formControlName="password"
                         [attr.aria-invalid]="invalid('password')"
                         [placeholder]="isEdit() ? 'Leave blank to keep the current password' : ''" />
                  @if (invalid('password')) { <p class="err">Password is required.</p> }
                </div>
              </div>

              <div class="row">
                <label for="firstName">First Name<span class="req">*</span></label>
                <div class="ctl">
                  <input id="firstName" formControlName="firstName" [attr.aria-invalid]="invalid('firstName')" />
                  @if (invalid('firstName')) { <p class="err">First name is required.</p> }
                </div>
              </div>

              <div class="row">
                <label for="middleName">Middle Name</label>
                <div class="ctl"><input id="middleName" formControlName="middleName" /></div>
              </div>

              <div class="row">
                <label for="surname">Last Name</label>
                <div class="ctl"><input id="surname" formControlName="surname" /></div>
              </div>

              <div class="row">
                <label id="genderLabel">Gender</label>
                <div class="ctl radios" role="radiogroup" aria-labelledby="genderLabel">
                  <label class="radio"><input type="radio" formControlName="gender" value="M" /> Male</label>
                  <label class="radio"><input type="radio" formControlName="gender" value="F" /> Female</label>
                </div>
              </div>

              <div class="row">
                <label for="dateOfBirth">DOB<span class="req">*</span></label>
                <div class="ctl">
                  <input id="dateOfBirth" type="date" formControlName="dateOfBirth"
                         [attr.aria-invalid]="invalid('dateOfBirth')" />
                  @if (invalid('dateOfBirth')) { <p class="err">Date of birth is required.</p> }
                </div>
              </div>

              <div class="row">
                <label for="insuranceNo">Insurance Policy No</label>
                <div class="ctl"><input id="insuranceNo" formControlName="insuranceNo" /></div>
              </div>

              <div class="row">
                <label for="email">Email ID<span class="req">*</span></label>
                <div class="ctl">
                  <input id="email" type="email" formControlName="email" [attr.aria-invalid]="invalid('email')" />
                  @if (invalid('email')) { <p class="err">Enter a valid email address.</p> }
                </div>
              </div>

              <div class="row">
                <label for="contactNo">Official Mobile No<span class="req">*</span></label>
                <div class="ctl">
                  <input id="contactNo" formControlName="contactNo" [attr.aria-invalid]="invalid('contactNo')" />
                  @if (invalid('contactNo')) { <p class="err">Mobile number is required.</p> }
                </div>
              </div>

              <div class="row">
                <label for="dateOfJoin">DOJ<span class="req">*</span></label>
                <div class="ctl">
                  <input id="dateOfJoin" type="date" formControlName="dateOfJoin"
                         [attr.aria-invalid]="invalid('dateOfJoin')" />
                  @if (invalid('dateOfJoin')) { <p class="err">Date of join is required.</p> }
                </div>
              </div>

              <div class="row">
                <label for="active">Is Active</label>
                <div class="ctl"><input id="active" type="checkbox" class="chk" formControlName="active" /></div>
              </div>

              <div class="row">
                <label for="emailExempted">Is Email Exempted</label>
                <div class="ctl"><input id="emailExempted" type="checkbox" class="chk" formControlName="emailExempted" /></div>
              </div>

              <div class="row">
                <label for="uanNo">UAN No</label>
                <div class="ctl"><input id="uanNo" formControlName="uanNo" /></div>
              </div>

              <div class="row">
                <label for="esicCode">ESIC No</label>
                <div class="ctl"><input id="esicCode" formControlName="esicCode" /></div>
              </div>

              <div class="row">
                <label for="epfNo">EPF No</label>
                <div class="ctl"><input id="epfNo" formControlName="epfNo" /></div>
              </div>

              <div class="row">
                <label for="fixedGross">Fixed Gross</label>
                <div class="ctl"><input id="fixedGross" class="num" formControlName="fixedGross" inputmode="decimal" /></div>
              </div>

              <div class="row">
                <label for="salaryCurrency">Salary Currency</label>
                <div class="ctl"><input id="salaryCurrency" formControlName="salaryCurrency" placeholder="e.g. KSH" /></div>
              </div>
            </div>

            <!-- --------------------------------------------------- right column -->
            <div class="col">
              <div class="row">
                <label for="companyCode">Organization Name<span class="req">*</span></label>
                <div class="ctl">
                  <select id="companyCode" formControlName="companyCode" [attr.aria-invalid]="invalid('companyCode')">
                    <option value="">--Select--</option>
                    @for (option of companies(); track option.id) { <option [value]="option.id">{{ option.text }}</option> }
                  </select>
                  @if (invalid('companyCode')) { <p class="err">Select a company.</p> }
                </div>
              </div>

              <div class="row">
                <label for="branchId">Branch<span class="req">*</span></label>
                <div class="ctl">
                  <select id="branchId" formControlName="branchId" [attr.aria-invalid]="invalid('branchId')">
                    <option value="">--Select--</option>
                    @for (option of branches(); track option.id) { <option [value]="option.id">{{ option.text }}</option> }
                  </select>
                  @if (invalid('branchId')) { <p class="err">Select a branch.</p> }
                </div>
              </div>

              <div class="row">
                <label for="deptCode">Department<span class="req">*</span></label>
                <div class="ctl">
                  <select id="deptCode" formControlName="deptCode" [attr.aria-invalid]="invalid('deptCode')">
                    <option value="">--Select--</option>
                    @for (option of departments(); track option.id) { <option [value]="option.id">{{ option.text }}</option> }
                  </select>
                  @if (invalid('deptCode')) { <p class="err">Select a department.</p> }
                </div>
              </div>

              <div class="row">
                <label for="designationCode">Designation<span class="req">*</span></label>
                <div class="ctl">
                  <select id="designationCode" formControlName="designationCode" [attr.aria-invalid]="invalid('designationCode')">
                    <option value="">--Select--</option>
                    @for (option of designations(); track option.id) { <option [value]="option.id">{{ option.text }}</option> }
                  </select>
                  @if (invalid('designationCode')) { <p class="err">Select a designation.</p> }
                </div>
              </div>

              <div class="row">
                <label for="gradeId">Grade<span class="req">*</span></label>
                <div class="ctl">
                  <select id="gradeId" formControlName="gradeId" [attr.aria-invalid]="invalid('gradeId')">
                    <option value="">--Select--</option>
                    @for (option of grades(); track option.id) { <option [value]="option.id">{{ option.text }}</option> }
                  </select>
                  @if (invalid('gradeId')) { <p class="err">Select a grade.</p> }
                </div>
              </div>

              <div class="row">
                <label for="employeeTypeId">Type Of Employment<span class="req">*</span></label>
                <div class="ctl">
                  <select id="employeeTypeId" formControlName="employeeTypeId" [attr.aria-invalid]="invalid('employeeTypeId')">
                    <option value="">--Select--</option>
                    @for (option of employeeTypes(); track option.id) { <option [value]="option.id">{{ option.text }}</option> }
                  </select>
                  @if (invalid('employeeTypeId')) { <p class="err">Select an employee type.</p> }
                </div>
              </div>

              <div class="row">
                <label for="relievingDate">Relieving Date</label>
                <div class="ctl"><input id="relievingDate" type="date" formControlName="relievingDate" /></div>
              </div>

              <div class="row">
                <label for="workCountry">Work Country</label>
                <div class="ctl"><input id="workCountry" formControlName="workCountry" /></div>
              </div>

              <div class="row">
                <label for="workLocation">Work Location</label>
                <div class="ctl"><input id="workLocation" formControlName="workLocation" /></div>
              </div>
            </div>
          </div>

          <div class="actions">
            <button type="button" class="btn" (click)="cancel()">Cancel</button>
            <button type="submit" class="btn btn--primary" [disabled]="saving()">
              {{ saving() ? 'Saving…' : isEdit() ? 'Update Employee' : 'Save Employee' }}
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

    .head__title { margin: 0; font-size: 1.35rem; font-weight: 700; letter-spacing: -0.02em; color: var(--trms-fg); }
    .head__sub { margin: 0.2rem 0 0; font-size: 0.8rem; color: var(--trms-muted); }

    .load-error {
      margin: 0 0 1rem;
      padding: 0.75rem 1rem;
      border: 1px solid var(--trms-danger);
      border-radius: var(--trms-radius);
      background: var(--trms-danger-soft);
      color: var(--trms-danger);
      font-size: 0.9rem;
    }

    .sheet { padding: 0.2rem; }

    .cols {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 0 2.75rem;
      align-items: start;
    }

    .col { display: flex; flex-direction: column; gap: 0.65rem; min-width: 0; }

    .row {
      display: grid;
      grid-template-columns: minmax(130px, 200px) minmax(0, 1fr);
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

    .ctl { display: flex; flex-direction: column; gap: 0.25rem; min-width: 0; }
    .ctl input, .ctl select { width: 100%; padding: 0.42rem 0.55rem; font-size: 0.88rem; }
    .ctl select { cursor: pointer; }
    .ctl input.mono, .ctl input.num { font-variant-numeric: tabular-nums; }
    .ctl input.num { text-align: right; }
    .ctl :is(input, select)[aria-invalid='true'] { border-color: var(--trms-danger); }

    .radios { flex-direction: row; align-items: center; gap: 1.1rem; padding-top: 0.4rem; }
    .radio { display: inline-flex; align-items: center; gap: 0.4rem; font-size: 0.87rem; color: var(--trms-fg); cursor: pointer; }
    .radio input { accent-color: var(--trms-accent); cursor: pointer; }

    input.chk { width: 17px; height: 17px; margin-top: 0.5rem; accent-color: var(--trms-accent); cursor: pointer; }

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
export class EmployeeForm implements OnInit {
  /** Route param — undefined on /master/employee/new. */
  readonly id = input<string>();

  private readonly formBuilder = inject(FormBuilder);
  private readonly employeeService = inject(EmployeeService);
  private readonly notifications = inject(NotificationService);
  private readonly router = inject(Router);

  protected readonly isEdit = computed(() => this.id() !== undefined);
  protected readonly saving = signal(false);
  protected readonly loadError = signal<string | null>(null);
  protected readonly empId = signal<string | null>(null);

  protected readonly companies = signal<readonly Option[]>([]);
  protected readonly branches = signal<readonly Option[]>([]);
  protected readonly departments = signal<readonly Option[]>([]);
  protected readonly designations = signal<readonly Option[]>([]);
  protected readonly grades = signal<readonly Option[]>([]);
  protected readonly employeeTypes = signal<readonly Option[]>([]);

  protected readonly form = this.formBuilder.nonNullable.group({
    firstName: ['', [Validators.required, Validators.maxLength(40)]],
    middleName: ['', Validators.maxLength(15)],
    surname: ['', Validators.maxLength(25)],
    gender: [''],
    dateOfBirth: ['', Validators.required],
    dateOfJoin: ['', Validators.required],
    email: ['', [Validators.required, Validators.email]],
    contactNo: ['', Validators.required],
    password: [''],
    active: [true],
    emailExempted: [false],
    companyCode: ['', Validators.required],
    branchId: ['', Validators.required],
    deptCode: ['', Validators.required],
    designationCode: ['', Validators.required],
    gradeId: ['', Validators.required],
    employeeTypeId: ['', Validators.required],
    salaryCurrency: [''],
    workLocation: [''],
    workCountry: [''],
    insuranceNo: [''],
    uanNo: [''],
    esicCode: [''],
    epfNo: [''],
    fixedGross: [''],
    relievingDate: [''],
  });

  constructor() {
    this.employeeService.companies().subscribe((options) => this.companies.set(options));
    this.employeeService.branches().subscribe((options) => this.branches.set(options));
    this.employeeService.departments().subscribe((options) => this.departments.set(options));
    this.employeeService.designations().subscribe((options) => this.designations.set(options));
    this.employeeService.grades().subscribe((options) => this.grades.set(options));
    this.employeeService.employeeTypes().subscribe((options) => this.employeeTypes.set(options));
  }

  /**
   * Loads the record being edited, or the next id for a new one.
   *
   * <p>Not in the constructor: router inputs are bound after construction, so `id()` reads
   * undefined there and the load would be skipped.
   */
  ngOnInit(): void {
    const raw = this.id();
    if (raw === undefined) {
      this.employeeService.nextEmployeeId().subscribe((nextId) => this.empId.set(nextId));
      // Password is required on Add only — see EmployeeBean.OnCreate on the backend.
      this.form.controls.password.addValidators(Validators.required);
      return;
    }

    this.empId.set(raw);
    this.employeeService.byId(raw).subscribe({
      next: (employee) => this.populate(employee),
      error: (error: unknown) =>
        this.loadError.set(
          error instanceof ApiFailure ? error.message : 'Employee could not be loaded.',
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
    const call = this.isEdit() ? this.employeeService.update(detail) : this.employeeService.create(detail);

    call.subscribe({
      next: () => {
        this.saving.set(false);
        this.notifications.success(`Employee ${this.isEdit() ? 'updated' : 'created'}.`);
        void this.router.navigate(['/master/employee']);
      },
      error: (error: unknown) => {
        this.saving.set(false);
        this.notifications.error(
          error instanceof ApiFailure ? error.message : 'The employee could not be saved.',
        );
      },
    });
  }

  protected cancel(): void {
    void this.router.navigate(['/master/employee']);
  }

  private populate(employee: EmployeeDetail): void {
    const text = (v: string | null | undefined): string => v ?? '';

    this.form.patchValue({
      firstName: text(employee.firstName),
      middleName: text(employee.middleName),
      surname: text(employee.surname),
      gender: text(employee.gender),
      dateOfBirth: text(employee.dateOfBirth),
      dateOfJoin: text(employee.dateOfJoin),
      email: text(employee.email),
      contactNo: text(employee.contactNo),
      active: employee.status !== 'N',
      emailExempted: employee.isEmailExempted === 'Y',
      companyCode: text(employee.companyCode),
      branchId: text(employee.branchId),
      deptCode: text(employee.deptCode),
      designationCode: text(employee.designationCode),
      gradeId: employee.gradeId === null ? '' : String(employee.gradeId),
      employeeTypeId: employee.employeeTypeId === null ? '' : String(employee.employeeTypeId),
      salaryCurrency: text(employee.salaryCurrency),
      workLocation: text(employee.workLocation),
      workCountry: text(employee.workCountry),
      insuranceNo: text(employee.insuranceNo),
      uanNo: text(employee.uanNo),
      esicCode: text(employee.esicCode),
      epfNo: text(employee.epfNo),
      fixedGross: employee.fixedGross === null ? '' : String(employee.fixedGross),
      relievingDate: text(employee.relievingDate),
    });
  }

  private toDetail(): EmployeeDetail {
    const v = this.form.getRawValue();
    const t = (s: string | null | undefined): string => (s ?? '').trim();

    return {
      empId: this.empId(),
      firstName: t(v.firstName),
      middleName: t(v.middleName),
      surname: t(v.surname),
      gender: t(v.gender),
      dateOfBirth: v.dateOfBirth,
      dateOfJoin: v.dateOfJoin,
      email: t(v.email),
      contactNo: t(v.contactNo),
      password: t(v.password),
      status: v.active ? 'Y' : 'N',
      designationCode: t(v.designationCode),
      designationName: null,
      deptCode: t(v.deptCode),
      deptName: null,
      gradeId: t(v.gradeId) === '' ? null : Number(v.gradeId),
      gradeName: null,
      employeeTypeId: t(v.employeeTypeId) === '' ? null : Number(v.employeeTypeId),
      employeeTypeName: null,
      companyCode: t(v.companyCode),
      companyName: null,
      branchId: t(v.branchId),
      branchName: null,
      salaryCurrency: t(v.salaryCurrency),
      workLocation: t(v.workLocation),
      workCountry: t(v.workCountry),
      insuranceNo: t(v.insuranceNo),
      uanNo: t(v.uanNo),
      esicCode: t(v.esicCode),
      epfNo: t(v.epfNo),
      fixedGross: t(v.fixedGross) === '' ? null : Number(v.fixedGross),
      isEmailExempted: v.emailExempted ? 'Y' : 'N',
      relievingDate: t(v.relievingDate),
    };
  }
}
