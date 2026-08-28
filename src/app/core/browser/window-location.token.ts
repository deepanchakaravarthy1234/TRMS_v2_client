import { InjectionToken } from '@angular/core';

/**
 * The slice of `window.location` / `history` the app needs for full-page navigation and for
 * reading the SAML callback fragment.
 *
 * <p>Exists as a test seam. `window.location` cannot be reassigned or have its properties redefined
 * in a real browser — Chrome enforces this even with `Object.defineProperty(…, { configurable:
 * true })` — so code calling `window.location.assign()` directly is untestable without actually
 * navigating away from the test runner. Injecting this narrow interface lets a spec substitute a
 * plain object.
 */
export interface WindowLocationLike {
  readonly origin: string;
  /** The URL fragment, including its leading `#`, or an empty string. */
  readonly hash: string;
  /** Full-page navigation. */
  assign(url: string): void;
  /**
   * Removes the fragment without adding a history entry.
   *
   * <p>Used after SAML sign-in so the tokens the backend put in the fragment do not linger in
   * browser history; `replaceState` rather than `pushState` so there is no entry to navigate back
   * onto and re-read them.
   */
  replaceHash(): void;
}

export const WINDOW_LOCATION = new InjectionToken<WindowLocationLike>('WINDOW_LOCATION', {
  providedIn: 'root',
  factory: () => ({
    get origin() {
      return window.location.origin;
    },
    get hash() {
      return window.location.hash;
    },
    assign: (url: string) => window.location.assign(url),
    replaceHash: () =>
      window.history.replaceState(
        null,
        '',
        window.location.pathname + window.location.search,
      ),
  }),
});
