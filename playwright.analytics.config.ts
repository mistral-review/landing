import { defineConfig, devices } from '@playwright/test';
import { resolveBasePath } from './src/lib/site.ts';
import {
	CONTAINMENT_IDENTITY_URL,
	CONTAINMENT_LOG_DIR,
	CONTAINMENT_PROXY_PORT,
	CONTAINMENT_PROXY_SERVER
} from './scripts/containment-constants.ts';

const PORT = 4174;
const ORIGIN = `http://localhost:${PORT}`;

// Analytics-enabled test target: same base-path selection as the main
// config, but the build injects a FIXTURE Clarity project ID (never the
// production ID) and allows localhost as an analytics host (the production
// hostname guard would otherwise block all events on localhost). ALL
// Clarity/vendor endpoints are fully contained offline through Playwright
// route interception in the spec — no real Clarity endpoint is contacted.
//
// CONTAINMENT (fail-closed, always on): this config STARTS
// scripts/deny-all-proxy.mjs itself as a second webServer entry
// (reuseExistingServer: false — an occupied port fails the run instead of
// being reused) and ALWAYS routes browser traffic through it via use.proxy.
// There is no optional environment switch: a missing or misspelled variable
// cannot silently disable containment. globalSetup verifies the proxy's
// identity before any browser launches; globalTeardown fails the run if the
// per-run proxy log (proxy-logs/denied-*.log) is missing, unreadable, or
// contains ANY denied external request. Port 8877 everywhere.
const base = resolveBasePath(process.env.BASE_PATH);

// Fixture ID: deliberately not the production project ID from issue #13.
const FIXTURE_CLARITY_ID = 'fixturetestid12345';

export default defineConfig({
	testDir: './tests',
	testMatch: 'analytics.spec.ts',
	testIgnore: 'analytics-guard.spec.ts',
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
			command: `PUBLIC_CLARITY_PROJECT_ID=${FIXTURE_CLARITY_ID} PUBLIC_CLARITY_ALLOWED_HOSTS=localhost pnpm build && pnpm preview --port ${PORT} --strictPort`,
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
