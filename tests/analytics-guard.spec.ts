import { expect, test } from '@playwright/test';
import { resolveBasePath } from '../src/lib/site';

// BLOCKER REGRESSION TEST (review finding): the hostname guard must prevent
// the vendor tag from loading on disallowed hosts. This config builds with
// a fixture project ID but DEFAULT allowed hosts (production domains only).
// Served on localhost, the runtime loader must exit silently:
//
//   - ZERO vendor requests (no https://www.clarity.ms/tag/... request)
//   - ZERO vendor loaded flag (window.__clarityLoaderLoaded is undefined)
//   - ZERO our-events/UTM tags (service-level guard also blocks)
//   - NO console errors or page errors
//
// The test is capable of failing: if the loader inserted the vendor tag,
// the route would capture the request and the assertions would fail.
// We do NOT accept undefined as proof — we actively route all clarity.ms
// requests and assert the count is exactly zero.

const BASE = resolveBasePath(process.env.BASE_PATH);
const LANDING = `${BASE}/`;
const FIXTURE_ID = 'fixture-test-id-12345';

test.describe('analytics hostname guard (default hosts, served on localhost)', () => {
	test('loader inserts ZERO vendor tags on a disallowed host', async ({ page }) => {
		const vendorRequests: string[] = [];
		const consoleErrors: string[] = [];
		const pageErrors: string[] = [];

		// Route ALL clarity.ms requests — if any fire, the guard failed.
		// We fulfill (not abort) so the test can detect the request cleanly.
		await page.route('**clarity.ms**', (route) => {
			vendorRequests.push(route.request().url());
			return route.fulfill({
				status: 200,
				contentType: 'application/javascript',
				body: 'window.__clarityVendorLoaded = (window.__clarityVendorLoaded || 0) + 1;'
			});
		});

		page.on('console', (msg) => {
			if (msg.type() === 'error') consoleErrors.push(msg.text());
		});
		page.on('pageerror', (err) => pageErrors.push(err.message));

		await page.goto(LANDING);
		await page.waitForLoadState('networkidle');

		// 1. ZERO vendor requests — the loader must not have inserted the tag.
		expect(vendorRequests).toHaveLength(0);

		// 2. ZERO vendor loaded flag.
		const vendorLoaded = await page.evaluate(
			() => (window as unknown as { __clarityVendorLoaded?: number }).__clarityVendorLoaded
		);
		expect(vendorLoaded).toBeUndefined();

		// 3. ZERO loader loaded flag.
		const loaderLoaded = await page.evaluate(
			() => (window as unknown as { __clarityLoaderLoaded?: boolean }).__clarityLoaderLoaded
		);
		expect(loaderLoaded).toBeUndefined();

		// 4. The loader script IS present in the HTML (same-origin, safe),
		//    but the vendor tag is NOT.
		const loaderScripts = await page.locator('script[src$="clarity-loader.js"]').count();
		expect(loaderScripts).toBe(1);
		const vendorTagInHtml = await page.locator(`script[src*="clarity.ms/tag/"]`).count();
		expect(vendorTagInHtml).toBe(0);

		// 5. NO console errors or page errors.
		expect(consoleErrors).toHaveLength(0);
		expect(pageErrors).toHaveLength(0);
	});

	test('service guard blocks events and UTM tags on a disallowed host', async ({
		page,
		context
	}, testInfo) => {
		const isWebKit = testInfo.project.name.includes('webkit');
		if (!isWebKit) await context.grantPermissions(['clipboard-read', 'clipboard-write']);

		// Route all clarity.ms to detect any accidental vendor load.
		const vendorRequests: string[] = [];
		await page.route('**clarity.ms**', (route) => {
			vendorRequests.push(route.request().url());
			return route.abort();
		});

		// Track calls to the queue stub (set up by clarity-consent.js).
		await page.addInitScript(() => {
			const calls: { method: string; args: unknown[] }[] = [];
			(window as unknown as { __clarityCalls: typeof calls }).__clarityCalls = calls;
			// Wrap the queue stub to record calls. The consent bootstrap
			// creates window.clarity; we hook after it runs by polling.
			const hook = () => {
				const w = window as unknown as {
					clarity?: ((...args: unknown[]) => void) & { q?: unknown[][] };
				};
				if (
					typeof w.clarity === 'function' &&
					!(w.clarity as unknown as { __hooked?: boolean }).__hooked
				) {
					const original = w.clarity;
					const wrapped = function (...args: unknown[]) {
						calls.push({ method: String(args[0]), args: args.slice(1) });
						return original.apply(window, args);
					};
					(wrapped as unknown as { __hooked: boolean }).__hooked = true;
					(wrapped as unknown as { q?: unknown[][] }).q = original.q;
					w.clarity = wrapped;
				}
			};
			// Poll for the consent bootstrap to create the stub.
			const interval = setInterval(() => {
				hook();
				if ((window as unknown as { clarity?: unknown }).clarity) clearInterval(interval);
			}, 10);
			setTimeout(() => clearInterval(interval), 5000);
		});

		await page.goto(`${LANDING}?utm_source=linkedin&utm_medium=social`);
		await page.waitForLoadState('networkidle');

		// Click Copy to attempt to fire an event.
		const group = page.getByRole('group', { name: 'setup terminal command', exact: true });
		await group.getByRole('button', { name: 'Copy setup terminal command' }).click();
		await expect(group.getByText('Copied to clipboard.')).toBeVisible();
		await page.waitForLoadState('networkidle');

		// ZERO vendor requests.
		expect(vendorRequests).toHaveLength(0);

		// The only calls in the queue should be the consentv2 default-denied
		// from clarity-consent.js (which runs on every host — it's same-origin
		// and makes no network request). NO events and NO set tags from the
		// service (the hostname guard blocks them).
		const calls = await page.evaluate(
			() =>
				(window as unknown as { __clarityCalls: { method: string; args: unknown[] }[] })
					.__clarityCalls
		);
		const events = calls.filter((c) => c.method === 'event');
		const sets = calls.filter((c) => c.method === 'set');
		expect(events).toHaveLength(0);
		expect(sets).toHaveLength(0);
	});

	test('no vendor tag URL appears anywhere in the static HTML', async ({ page }) => {
		// Route all clarity.ms to detect any request.
		const vendorRequests: string[] = [];
		await page.route('**clarity.ms**', (route) => {
			vendorRequests.push(route.request().url());
			return route.abort();
		});

		await page.goto(LANDING);

		// The raw HTML must not contain the vendor tag URL.
		const html = await page.content();
		expect(html).not.toContain(`https://www.clarity.ms/tag/${FIXTURE_ID}`);
		expect(html).not.toContain('clarity.ms/tag/');

		// And no vendor request was made.
		await page.waitForLoadState('networkidle');
		expect(vendorRequests).toHaveLength(0);
	});
});
