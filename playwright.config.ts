import { defineConfig, devices } from '@playwright/test';

const PORT = 4173;
const ORIGIN = `http://localhost:${PORT}`;

export default defineConfig({
	testDir: './tests',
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
		// Build the static site and serve it from the /landing/ base path,
		// exactly like the GitHub Pages project site.
		command: `pnpm build && pnpm preview --port ${PORT} --strictPort`,
		url: `${ORIGIN}/landing/`,
		reuseExistingServer: !process.env.CI,
		timeout: 180_000
	}
});
