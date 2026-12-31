import { defineConfig, devices } from '@playwright/test';
import { resolveBasePath } from './src/lib/site.ts';
import {
	CONTAINMENT_IDENTITY_URL,
	CONTAINMENT_LOG_DIR,
	CONTAINMENT_PROXY_PORT,
	CONTAINMENT_PROXY_SERVER
} from './scripts/containment-constants.ts';

const PORT = 4175;
const ORIGIN = `http://localhost:${PORT}`;

// Hostname-guard test target: builds with a fixture Clarity project ID but
// DEFAULT allowed hosts (production domains only — localhost is NOT
// included). Served on localhost, the runtime loader must refuse to insert
// the vendor tag: zero vendor requests, zero vendor loaded flag, zero
// events/UTM, no console errors. This is the blocker regression test for
// the review finding that the static vendor-tag path bypassed the guard.
//
// CONTAINMENT (fail-closed, always on): identical to
// playwright.analytics.config.ts — this config STARTS
// scripts/deny-all-proxy.mjs as a second webServer entry
// (reuseExistingServer: false) and ALWAYS sets use.proxy; globalSetup
// verifies proxy identity before any browser launches and globalTeardown
// fails the run on any denied external request recorded in the per-run log
// (proxy-logs/denied-*.log). No optional environment switch. Port 8877.
const base = resolveBasePath(process.env.BASE_PATH);

// Fixture ID: deliberately not the production project ID from issue #13.
const FIXTURE_CLARITY_ID = 'fixturetestid12345';

export default defineConfig({
	testDir: './tests',
	testMatch: 'analytics-guard.spec.ts',
	fullyParallel: true,
	forbidOnly: !!process.env.CI,
	retries: process.env.CI ? 2 : 0,
	reporter: process.env.CI ? 'github' : 'list',
	globalSetup: './scripts/containment-global-setup.ts',
	globalTeardown: './scripts/containment-global-teardown.ts',
	use: {
		baseURL: ORIGIN,
		trace: 'on-first-retry',
		// Always on — no environment fallback. If the proxy is not running,
		// browsers fail to reach anything external instead of going direct.
		proxy: { server: CONTAINMENT_PROXY_SERVER }
	},
	projects: [
		{
			name: 'desktop',
			use: { ...devices['Desktop Chrome'] }
		},
		{
			name: 'mobile',
			use: { ...devices['Pixel 7'] }
		},
		{
			name: 'desktop-webkit',
			use: { ...devices['Desktop Safari'] }
		},
		{
			name: 'mobile-webkit',
			use: { ...devices['Pixel 7'], browserName: 'webkit' }
		}
	],
	webServer: [
		{
			// NOTE: no PUBLIC_CLARITY_ALLOWED_HOSTS override — defaults to
			// production domains only. localhost must be blocked by the loader.
			command: `PUBLIC_CLARITY_PROJECT_ID=${FIXTURE_CLARITY_ID} pnpm build && pnpm preview --port ${PORT} --strictPort`,
			url: `${ORIGIN}${base}/`,
			reuseExistingServer: !process.env.CI,
			timeout: 180_000
		},
		{
			// Fail-closed containment proxy, started by Playwright itself.
			// reuseExistingServer: false → an occupied port or wrong process
			// fails the run with an actionable error before any browser starts.
			name: 'deny-all-proxy',
			command: 'node scripts/deny-all-proxy.mjs',
			url: CONTAINMENT_IDENTITY_URL,
			reuseExistingServer: false,
			timeout: 30_000,
			env: {
				PROXY_PORT: String(CONTAINMENT_PROXY_PORT),
				PROXY_LOG_DIR: CONTAINMENT_LOG_DIR
			},
			stdout: 'pipe',
			stderr: 'pipe'
		}
	]
});
