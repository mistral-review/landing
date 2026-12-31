/**
 * Shared containment constants for the analytics Playwright suites.
 *
 * Imported by playwright.analytics.config.ts, playwright.analytics-guard.config.ts,
 * scripts/containment-global-setup.ts and scripts/containment-global-teardown.ts.
 *
 * The proxy script (scripts/deny-all-proxy.mjs) mirrors IDENTITY_NAME /
 * IDENTITY_VERSION / the default port as plain JS constants — globalSetup
 * fails closed if the two sides ever drift apart.
 *
 * Port 8877 is used everywhere (configs, proxy header, docs). Do not change
 * it in one place only.
 */
export const CONTAINMENT_PROXY_PORT = 8877;
export const CONTAINMENT_PROXY_HOST = '127.0.0.1';
export const CONTAINMENT_PROXY_SERVER = `http://${CONTAINMENT_PROXY_HOST}:${CONTAINMENT_PROXY_PORT}`;
export const CONTAINMENT_IDENTITY_URL = `${CONTAINMENT_PROXY_SERVER}/__proxy_identity__`;
export const CONTAINMENT_IDENTITY_NAME = 'mistral-review-deny-all-proxy';
export const CONTAINMENT_IDENTITY_VERSION = 2;

/** Log directory name, resolved by the proxy against the config directory (repo root). */
export const CONTAINMENT_LOG_DIR = 'proxy-logs';

/** Environment variable globalSetup uses to hand the log path to globalTeardown. */
export const CONTAINMENT_LOG_FILE_ENV = 'CONTAINMENT_LOG_FILE';
