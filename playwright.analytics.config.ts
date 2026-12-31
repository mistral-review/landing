import { defineConfig, devices } from '@playwright/test';
import { resolveBasePath } from './src/lib/site.ts';

const PORT = 4174;
const ORIGIN = `http://localhost:${PORT}`;

// Analytics-enabled test target: same base-path selection as the main
// config, but the build injects a FIXTURE Clarity project ID (never the
// production ID) and allows localhost as an analytics host (the production
// hostname guard would otherwise block all events on localhost). ALL
// Clarity/vendor endpoints are fully contained offline through Playwright
// route interception in the spec — no real Clarity endpoint is contacted.
const base = resolveBasePath(process.env.BASE_PATH);

// Fixture ID: deliberately not the production project ID from issue #13.
const FIXTURE_CLARITY_ID = 'fixture-test-id-12345';

export default defineConfig({
	testDir: './tests',
	testMatch: 'analytics.spec.ts',
	testIgnore: 'analytics-guard.spec.ts',
	fullyParallel: true,
	forbidOnly: !!process.env.CI,
	retries: process.env.CI ? 2 : 0,
	reporter: process.env.CI ? 'github' : 'list',
	use: {
		baseURL: ORIGIN,
		trace: 'on-first-retry'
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
		command: `PUBLIC_CLARITY_PROJECT_ID=${FIXTURE_CLARITY_ID} PUBLIC_CLARITY_ALLOWED_HOSTS=localhost pnpm build && pnpm preview --port ${PORT} --strictPort`,
		url: `${ORIGIN}${base}/`,
		reuseExistingServer: !process.env.CI,
		timeout: 180_000
	}
});
