import { Routes } from '@angular/router';

/**
 * Master module routes, mounted at `/master` inside the authenticated shell.
 *
 * <p>One route pair per migrated master screen. Screens still on legacy appear only as cards on
 * the landing page — no dead routes.
 */
export const MASTER_ROUTES: Routes = [
  {
    path: '',
    loadComponent: () => import('./master-home').then((m) => m.MasterHome),
    title: 'Master · TRMS',
  },
  {
    path: 'truck',
    loadComponent: () => import('./truck/truck-list').then((m) => m.TruckList),
    title: 'Truck Master · TRMS',
  },
  {
    path: 'truck/new',
    loadComponent: () => import('./truck/truck-form').then((m) => m.TruckForm),
    title: 'Add Truck · TRMS',
  },
  {
    path: 'truck/:id/edit',
    loadComponent: () => import('./truck/truck-form').then((m) => m.TruckForm),
    title: 'Edit Truck · TRMS',
  },
  {
    path: 'trailer',
    loadComponent: () => import('./trailer/trailer-list').then((m) => m.TrailerList),
    title: 'Trailer Master · TRMS',
  },
  {
    path: 'trailer/new',
    loadComponent: () => import('./trailer/trailer-form').then((m) => m.TrailerForm),
    title: 'Add Trailer · TRMS',
  },
  {
    path: 'trailer/:id/edit',
    loadComponent: () => import('./trailer/trailer-form').then((m) => m.TrailerForm),
    title: 'Edit Trailer · TRMS',
  },
  {
    path: 'truck-trailer',
    loadComponent: () =>
      import('./truck-trailer/truck-trailer-list').then((m) => m.TruckTrailerList),
    title: 'Truck-Trailer Mapping · TRMS',
  },
  {
    path: 'truck-trailer/new',
    loadComponent: () =>
      import('./truck-trailer/truck-trailer-form').then((m) => m.TruckTrailerForm),
    title: 'Add Truck-Trailer Mapping · TRMS',
  },
  {
    path: 'truck-trailer/:id/edit',
    loadComponent: () =>
      import('./truck-trailer/truck-trailer-form').then((m) => m.TruckTrailerForm),
    title: 'Edit Truck-Trailer Mapping · TRMS',
  },
  {
    path: 'truck-driver',
    loadComponent: () => import('./truck-driver/truck-driver-list').then((m) => m.TruckDriverList),
    title: 'Truck-Driver Mapping · TRMS',
  },
  {
    path: 'truck-driver/new',
    loadComponent: () => import('./truck-driver/truck-driver-form').then((m) => m.TruckDriverForm),
    title: 'Add Truck-Driver Mapping · TRMS',
  },
  {
    path: 'truck-driver/:id/edit',
    loadComponent: () => import('./truck-driver/truck-driver-form').then((m) => m.TruckDriverForm),
    title: 'Edit Truck-Driver Mapping · TRMS',
  },
  {
    path: 'employee',
    loadComponent: () => import('./employee/employee-list').then((m) => m.EmployeeList),
    title: 'Employee Master · TRMS',
  },
  {
    path: 'employee/new',
    loadComponent: () => import('./employee/employee-form').then((m) => m.EmployeeForm),
    title: 'Add Employee · TRMS',
  },
  {
    path: 'employee/:id/edit',
    loadComponent: () => import('./employee/employee-form').then((m) => m.EmployeeForm),
    title: 'Edit Employee · TRMS',
  },
  {
    path: 'attendance',
    loadComponent: () =>
      import('./attendance/attendance-report').then((m) => m.AttendanceReport),
    title: 'Attendance Report · TRMS',
  },
  {
    path: 'staff',
    loadComponent: () => import('./staff/staff-master').then((m) => m.StaffMaster),
    title: 'Staff Master · TRMS',
  },
  {
    path: 'guideline',
    loadComponent: () => import('./guideline/guideline-list').then((m) => m.GuidelineList),
    title: 'Guideline Values · TRMS',
  },
  {
    path: 'guideline/new',
    loadComponent: () => import('./guideline/guideline-form').then((m) => m.GuidelineForm),
    title: 'Add Guideline Value · TRMS',
  },
  {
    path: 'guideline/:id/edit',
    loadComponent: () => import('./guideline/guideline-form').then((m) => m.GuidelineForm),
    title: 'Edit Guideline Value · TRMS',
  },
  {
    path: 'tyre',
    loadComponent: () => import('./tyre/tyre-list').then((m) => m.TyreList),
    title: 'Tyre Master · TRMS',
  },
  {
    path: 'tyre/new',
    loadComponent: () => import('./tyre/tyre-form').then((m) => m.TyreForm),
    title: 'Add Tyre · TRMS',
  },
  {
    path: 'tyre/:id/edit',
    loadComponent: () => import('./tyre/tyre-form').then((m) => m.TyreForm),
    title: 'Edit Tyre · TRMS',
  },
  {
    path: 'replacement',
    loadComponent: () => import('./replacement/replacement-list').then((m) => m.ReplacementList),
    title: 'Replacement Planner · TRMS',
  },
  {
    path: 'replacement/new',
    loadComponent: () => import('./replacement/replacement-form').then((m) => m.ReplacementForm),
    title: 'Add Reminder · TRMS',
  },
  {
    path: 'replacement/:id/edit',
    loadComponent: () => import('./replacement/replacement-form').then((m) => m.ReplacementForm),
    title: 'Edit Reminder · TRMS',
  },
  {
    path: 'expense-type',
    loadComponent: () => import('./expense-type/expense-type-list').then((m) => m.ExpenseTypeList),
    title: 'Expense Type · TRMS',
  },
  {
    path: 'expense-type/new',
    loadComponent: () => import('./expense-type/expense-type-form').then((m) => m.ExpenseTypeForm),
    title: 'Add Expense Type · TRMS',
  },
  {
    path: 'expense-type/:id/edit',
    loadComponent: () => import('./expense-type/expense-type-form').then((m) => m.ExpenseTypeForm),
    title: 'Edit Expense Type · TRMS',
  },
];
