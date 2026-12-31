import { defineConfig, devices } from '@playwright/test';
import { resolveBasePath } from './src/lib/site.ts';

const PORT = 4175;
const ORIGIN = `http://localhost:${PORT}`;

// Hostname-guard test target: builds with a fixture Clarity project ID but
// DEFAULT allowed hosts (production domains only — localhost is NOT
// included). Served on localhost, the runtime loader must refuse to insert
// the vendor tag: zero vendor requests, zero vendor loaded flag, zero
// events/UTM, no console errors. This is the blocker regression test for
// the review finding that the static vendor-tag path bypassed the guard.
const base = resolveBasePath(process.env.BASE_PATH);

// Fixture ID: deliberately not the production project ID from issue #13.
const FIXTURE_CLARITY_ID = 'fixturetestid12345';

const proxyServer = process.env.PLAYWRIGHT_PROXY;

export default defineConfig({
	testDir: './tests',
	testMatch: 'analytics-guard.spec.ts',
	fullyParallel: true,
	forbidOnly: !!process.env.CI,
	retries: process.env.CI ? 2 : 0,
	reporter: process.env.CI ? 'github' : 'list',
	use: {
		baseURL: ORIGIN,
		trace: 'on-first-retry',
		...(proxyServer ? { proxy: { server: proxyServer } } : {})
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
	webServer: {
		// NOTE: no PUBLIC_CLARITY_ALLOWED_HOSTS override — defaults to
		// production domains only. localhost must be blocked by the loader.
		command: `PUBLIC_CLARITY_PROJECT_ID=${FIXTURE_CLARITY_ID} pnpm build && pnpm preview --port ${PORT} --strictPort`,
		url: `${ORIGIN}${base}/`,
		reuseExistingServer: !process.env.CI,
		timeout: 180_000
	}
});
