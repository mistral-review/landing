import { defineConfig, devices } from '@playwright/test';
import { resolveBasePath } from './src/lib/site.ts';

const PORT = 4173;
const ORIGIN = `http://localhost:${PORT}`;

// Same target selection as the build (see vite.config.ts and
// src/lib/site.ts): BASE_PATH unset serves the GitHub Pages project site
// under /landing/, BASE_PATH=/ serves the production root site.
const base = resolveBasePath(process.env.BASE_PATH);

export default defineConfig({
	testDir: './tests',
	// The analytics specs require builds with a fixture Clarity project ID;
	// they run through playwright.analytics.config.ts (pnpm test:analytics)
	// and playwright.analytics-guard.config.ts (pnpm test:analytics-guard).
	testIgnore: ['analytics.spec.ts', 'analytics-guard.spec.ts'],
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
		// Build the static site for the current target and serve it from its
		// base path, exactly like the target serves it in production.
		// PUBLIC_CLARITY_PROJECT_ID is forced EMPTY so a developer exporting
		// the real ID cannot accidentally build an enabled site that most
		// tests (which lack Clarity routes) would leak requests from.
		command: `PUBLIC_CLARITY_PROJECT_ID='' pnpm build && pnpm preview --port ${PORT} --strictPort`,
		url: `${ORIGIN}${base}/`,
		reuseExistingServer: !process.env.CI,
		timeout: 180_000
	}
});
