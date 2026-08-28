import { UpperCasePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { NavigationEnd, Router, RouterLink, RouterOutlet } from '@angular/router';
import { toSignal } from '@angular/core/rxjs-interop';
import { filter, map } from 'rxjs';

import { AuthService } from '../../core/auth/auth.service';
import { NotificationService } from '../../core/notification/notification.service';

interface MenuChild {
  readonly label: string;
  /** Route when the screen is migrated; absent items announce themselves as legacy-only. */
  readonly route?: string;
}

interface Menu {
  readonly label: string;
  /** Route for the whole module's landing page, when it has one. */
  readonly route?: string;
  readonly children?: readonly MenuChild[];
}

/**
 * Layout for authenticated screens: logo, module menu bar, user menu, breadcrumb, footer.
 *
 * <p>Menus mirror the legacy navigation. A module whose screens have been migrated gets a real
 * dropdown (Master, currently); the rest render as buttons that say the module is still on legacy
 * rather than linking into routes that do not exist.
 */
@Component({
  selector: 'app-shell',
  imports: [RouterOutlet, RouterLink, UpperCasePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './shell.html',
  styleUrl: './shell.scss',
})
export class Shell {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  protected readonly notificationService = inject(NotificationService);
  protected readonly user = this.auth.user;

  /** The legacy module menus, in their original order. Master is live; the rest are pending. */
  protected readonly menus: readonly Menu[] = [
    {
      label: 'Master',
      children: [
        { label: 'Truck ', route: '/master/truck' },
        { label: 'Trailer', route: '/master/trailer' },
        { label: 'Truck–Trailer Mapping', route: '/master/truck-trailer' },
        { label: 'Employee Master', route: '/master/employee' },
        { label: 'Staff Master', route: '/master/staff' },
        { label: 'Attendance Report', route: '/master/attendance' },
        { label: 'Truck–Driver Mapping', route: '/master/truck-driver' },
        { label: 'Guideline Values', route: '/master/guideline' },
        { label: 'Replacement Planner', route: '/master/replacement' },
        { label: 'Tyre Master', route: '/master/tyre' },
        { label: 'Expense Type', route: '/master/expense-type' },
        { label: 'Customer Master' },
        { label: 'Location Master' },
      ],
    },
    { label: 'Operation' },
    { label: 'Admin' },
    { label: 'Sales' },
    { label: 'Finance' },
    { label: 'MIS' },
    { label: 'Truck Tracking' },
    { label: 'Payroll' },
    { label: 'HRMS' },
    { label: 'IT' },
  ];

  /** Which dropdown is open. Click-toggled rather than hover so it works on touch. */
  protected readonly openMenu = signal<string | null>(null);

  protected readonly year = new Date().getFullYear();

  /** Current URL as a signal, driving both the breadcrumb and menu active states. */
  private readonly currentUrl = toSignal(
    this.router.events.pipe(
      filter((e): e is NavigationEnd => e instanceof NavigationEnd),
      map((e) => e.urlAfterRedirects),
    ),
    { initialValue: this.router.url },
  );

  /** Breadcrumb, derived from the current URL rather than kept by hand. */
  protected readonly pageTitle = computed(() => titleForUrl(this.currentUrl()));

  protected isModuleActive(menu: Menu): boolean {
    return menu.route !== undefined && this.currentUrl().startsWith(menu.route);
  }

  protected toggleMenu(label: string): void {
    this.openMenu.update((current) => (current === label ? null : label));
  }

  protected closeMenus(): void {
    this.openMenu.set(null);
  }

  protected openChild(child: MenuChild): void {
    this.closeMenus();
    if (child.route) {
      void this.router.navigateByUrl(child.route);
    } else {
      this.notificationService.info(`${child.label} has not been migrated yet.`);
    }
  }

  protected openPendingModule(module: string): void {
    this.notificationService.info(`The ${module} module has not been migrated yet.`);
  }

  protected signOut(): void {
    // logout() clears local state even if the server call fails, so this always lands on /login.
    this.auth.logout().subscribe(() => {
      void this.router.navigate(['/login']);
    });
  }
}

function titleForUrl(url: string): string {
  const path = url.split('?')[0];
  if (path.startsWith('/master/truck')) {
    if (path.endsWith('/new')) return 'Master / Truck / Add';
    if (path.endsWith('/edit')) return 'Master / Truck / Edit';
    return 'Master / Truck';
  }
  if (path.startsWith('/master')) return 'Master';
  return 'DashBoard';
}
