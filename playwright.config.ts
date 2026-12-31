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
	// The analytics spec requires a build with a fixture Clarity project ID;
	// it runs through playwright.analytics.config.ts (pnpm test:analytics).
	testIgnore: 'analytics.spec.ts',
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
		command: `pnpm build && pnpm preview --port ${PORT} --strictPort`,
		url: `${ORIGIN}${base}/`,
		reuseExistingServer: !process.env.CI,
		timeout: 180_000
	}
});
