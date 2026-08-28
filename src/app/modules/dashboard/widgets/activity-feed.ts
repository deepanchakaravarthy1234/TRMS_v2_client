import { ChangeDetectionStrategy, Component, input } from '@angular/core';

import { ActivityItem } from '../dashboard.metrics';

/**
 * Recent activity and alerts.
 *
 * <p>Severity is carried by a coloured rail and a dot rather than by tinting the whole row: a feed
 * where every entry has a full-width background colour becomes hard to scan, and the critical items
 * stop standing out once several rows compete.
 */
@Component({
  selector: 'trms-activity-feed',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ul class="feed">
      @for (item of items(); track item.id; let i = $index) {
        <li class="item" [attr.data-severity]="item.severity"
            [style.animation-delay]="i * 60 + 'ms'">
          <span class="item__dot" aria-hidden="true"></span>

          <div class="item__body">
            <p class="item__title">{{ item.title }}</p>
            <p class="item__detail">{{ item.detail }}</p>
          </div>

          <time class="item__time">{{ item.time }}</time>
        </li>
      } @empty {
        <li class="empty">No recent activity.</li>
      }
    </ul>
  `,
  styles: `
    :host { display: block; }

    .feed {
      list-style: none;
      margin: 0;
      padding: 0;
      display: flex;
      flex-direction: column;
      gap: 0.4rem;
    }

    .item {
      position: relative;
      display: flex;
      align-items: flex-start;
      gap: 0.7rem;
      padding: 0.7rem 0.75rem 0.7rem 0.9rem;
      border-radius: 12px;
      background: rgba(255, 255, 255, 0.55);
      border: 1px solid rgba(15, 23, 42, 0.05);
      animation: rise 0.5s cubic-bezier(0.22, 1, 0.36, 1) both;
      transition: background 0.18s ease, transform 0.18s ease;
    }

    .item:hover {
      background: rgba(255, 255, 255, 0.9);
      transform: translateX(2px);
    }

    /* Severity rail down the left edge. */
    .item::before {
      content: "";
      position: absolute;
      left: 0;
      top: 0.55rem;
      bottom: 0.55rem;
      width: 3px;
      border-radius: 999px;
      background: var(--sev);
    }

    .item__dot {
      width: 0.5rem;
      height: 0.5rem;
      margin-top: 0.35rem;
      border-radius: 50%;
      background: var(--sev);
      flex-shrink: 0;
      box-shadow: 0 0 0 3px color-mix(in srgb, var(--sev) 18%, transparent);
    }

    .item__body { min-width: 0; flex: 1; }

    .item__title {
      margin: 0;
      font-size: 0.82rem;
      font-weight: 600;
      color: #0f172a;
      line-height: 1.35;
    }

    .item__detail {
      margin: 0.15rem 0 0;
      font-size: 0.75rem;
      color: #64748b;
      line-height: 1.35;
    }

    .item__time {
      font-size: 0.7rem;
      color: #94a3b8;
      white-space: nowrap;
      flex-shrink: 0;
    }

    .item[data-severity='info']     { --sev: #3538f5; }
    .item[data-severity='success']  { --sev: #10b981; }
    .item[data-severity='warning']  { --sev: #f59e0b; }
    .item[data-severity='critical'] { --sev: #ef4444; }

    .empty {
      padding: 2rem 0;
      text-align: center;
      color: #94a3b8;
      font-size: 0.82rem;
      font-style: italic;
    }

    @keyframes rise {
      from { opacity: 0; transform: translateY(6px); }
      to   { opacity: 1; transform: translateY(0); }
    }

    @media (prefers-reduced-motion: reduce) {
      .item { animation: none; transition: none; }
      .item:hover { transform: none; }
    }
  `,
})
export class ActivityFeed {
  readonly items = input.required<readonly ActivityItem[]>();
}
