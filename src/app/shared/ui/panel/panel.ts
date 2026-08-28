import { ChangeDetectionStrategy, Component, input, output, signal } from '@angular/core';

/**
 * The grey title bar + body wrapper every dashboard widget sits in, reproduced from the legacy
 * TRMS dashboard where each panel carried the same three controls on the right of its header:
 * refresh, expand, and collapse.
 *
 * <p>Collapse is handled internally (it is pure view state). Refresh and expand are emitted for the
 * host to act on, since only the host knows what "reload this panel" means.
 */
@Component({
  selector: 'trms-panel',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="panel" [class.panel--collapsed]="collapsed()">
      <header class="panel__bar">
        <h2 class="panel__title">{{ title() }}</h2>

        <div class="panel__tools">
          <button
            type="button"
            class="panel__tool"
            [attr.aria-label]="'Refresh ' + title()"
            [disabled]="loading()"
            (click)="refresh.emit()"
          >
            <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor"
                 stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d="M21 12a9 9 0 1 1-3-6.7"/><path d="M21 4v5h-5"/>
            </svg>
          </button>

          <button
            type="button"
            class="panel__tool"
            [attr.aria-label]="'Expand ' + title()"
            (click)="expand.emit()"
          >
            <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor"
                 stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d="M15 3h6v6"/><path d="M9 21H3v-6"/><path d="M21 3l-7 7"/><path d="M3 21l7-7"/>
            </svg>
          </button>

          <button
            type="button"
            class="panel__tool"
            [attr.aria-expanded]="!collapsed()"
            [attr.aria-label]="(collapsed() ? 'Expand ' : 'Collapse ') + title()"
            (click)="toggle()"
          >
            <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor"
                 stroke-width="2" stroke-linecap="round" stroke-linejoin="round"
                 [style.transform]="collapsed() ? 'rotate(180deg)' : null" aria-hidden="true">
              <path d="M6 9l6 6 6-6"/>
            </svg>
          </button>
        </div>
      </header>

      @if (!collapsed()) {
        <div class="panel__body">
          <ng-content />
        </div>
      }
    </section>
  `,
  styles: `
    :host { display: block; }

    /* Flat and opaque, from the tokens. This panel previously used a translucent white with a
       backdrop blur, which read as a different design language from the rest of the application
       and shifted appearance depending on what happened to sit behind it. */
    .panel {
      margin-bottom: 1rem;
      border: 1px solid var(--trms-border);
      border-radius: var(--trms-radius);
      background: var(--trms-surface);
      overflow: hidden;
    }

    .panel__bar {
      display: flex;
      align-items: center;
      gap: 1rem;
      padding: 0.7rem 1rem;
      background: var(--trms-surface-sunk);
      border-bottom: 1px solid var(--trms-border);
    }

    .panel--collapsed .panel__bar { border-bottom: none; }

    .panel__title {
      margin: 0;
      font-size: 0.9rem;
      font-weight: 600;
      letter-spacing: -0.012em;
      color: var(--trms-fg);
    }

    .panel__tools {
      margin-left: auto;
      display: flex;
      gap: 0.3rem;
    }

    .panel__tool {
      display: grid;
      place-items: center;
      width: 1.7rem;
      height: 1.7rem;
      padding: 0;
      border: none;
      background: none;
      color: var(--trms-muted);
      cursor: pointer;
      border-radius: var(--trms-radius);
      transition: color 0.16s ease, background 0.16s ease;

      &:hover:not(:disabled) {
        color: var(--trms-fg);
        background: var(--trms-surface-hover);
      }
      &:disabled { opacity: 0.4; cursor: not-allowed; }

      svg { transition: transform 0.2s ease; }
    }

    .panel__body { padding: 1rem; }

    @media (prefers-reduced-motion: reduce) {
      .panel__tool, .panel__tool svg { transition: none; }
    }
  `,
})
export class Panel {
  readonly title = input.required<string>();
  readonly loading = input(false);

  readonly refresh = output<void>();
  readonly expand = output<void>();

  protected readonly collapsed = signal(false);

  protected toggle(): void {
    this.collapsed.update((value) => !value);
  }
}
