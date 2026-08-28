import { Injectable, signal } from '@angular/core';

export type NotificationLevel = 'success' | 'error' | 'info';

export interface Notification {
  readonly id: number;
  readonly level: NotificationLevel;
  readonly message: string;
}

/**
 * Transient user-facing messages.
 *
 * <p>Replaces the legacy pair of overlapping services — `logger.logSuccess/logError` and the
 * `toaster` module — which were used interchangeably, sometimes both in the same controller.
 */
@Injectable({ providedIn: 'root' })
export class NotificationService {
  private static readonly DISMISS_AFTER_MS = 5000;

  private nextId = 1;
  private readonly items = signal<readonly Notification[]>([]);

  readonly notifications = this.items.asReadonly();

  success(message: string): void {
    this.push('success', message);
  }

  error(message: string): void {
    this.push('error', message);
  }

  info(message: string): void {
    this.push('info', message);
  }

  dismiss(id: number): void {
    this.items.update((current) => current.filter((item) => item.id !== id));
  }

  private push(level: NotificationLevel, message: string): void {
    const id = this.nextId++;
    this.items.update((current) => [...current, { id, level, message }]);
    // Errors stay until dismissed: an error that vanishes before it is read is worse than none.
    if (level !== 'error') {
      setTimeout(() => this.dismiss(id), NotificationService.DISMISS_AFTER_MS);
    }
  }
}
