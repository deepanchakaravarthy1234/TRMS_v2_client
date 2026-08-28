/**
 * Production environment.
 *
 * <p>Swapped in at build time via `angular.json`'s `fileReplacements` for the
 * `production` configuration. Set the real gateway origin before deploying —
 * this placeholder intentionally does not guess one.
 */
export const environment = {
  production: true,
  apiBaseUrl: 'https://REPLACE_WITH_PRODUCTION_GATEWAY_ORIGIN',
};
