import { expect, test, type Page } from '@playwright/test';
import { resolveBasePath } from '../src/lib/site';

// These tests run against a build made WITH a fixture Clarity project ID
// (PUBLIC_CLARITY_PROJECT_ID=fixture-test-id-12345, see
// playwright.analytics.config.ts). The vendor script is mocked through
// Playwright route interception: no real Clarity endpoint is contacted.
//
// The fixture ID is deliberately NOT the production project ID. The real
// project is validated only after the maintainer deploys an authorized
// build (see issue #13 acceptance criteria).

const BASE = resolveBasePath(process.env.BASE_PATH);
const LANDING = `${BASE}/`;
const FIXTURE_ID = 'fixture-test-id-12345';

/** Calls recorded by the mocked window.clarity queue. */
interface ClarityCall {
	method: string;
	args: unknown[];
}

/**
 * Install a mock window.clarity that records every call, then serve a mock
 * vendor script that replays the queue — exactly like the real Clarity tag
 * does on load. Returns a handle to read the recorded calls.
 */
async function mockClarity(page: Page): Promise<() => Promise<ClarityCall[]>> {
	await page.addInitScript(() => {
		const calls: { method: string; args: unknown[] }[] = [];
		(window as unknown as { __clarityCalls: typeof calls }).__clarityCalls = calls;
		const queue = function (...args: unknown[]) {
			calls.push({ method: String(args[0]), args: args.slice(1) });
		};
		(queue as unknown as { q: unknown[][] }).q = [];
		(window as unknown as { clarity: typeof queue }).clarity = queue;
	});
	// Mock the vendor script: a no-op that signals it loaded.
	await page.route(`https://www.clarity.ms/tag/${FIXTURE_ID}`, (route) =>
		route.fulfill({
			status: 200,
			contentType: 'application/javascript',
			body: 'window.__clarityVendorLoaded = (window.__clarityVendorLoaded || 0) + 1;'
		})
	);
	// Block any other Clarity endpoint (collect, images…).
	await page.route('https://www.clarity.ms/**', (route) => route.abort());
	await page.route('https://c.clarity.ms/**', (route) => route.abort());
	return () =>
		page.evaluate(() => (window as unknown as { __clarityCalls: ClarityCall[] }).__clarityCalls);
}

test.describe('analytics (enabled build — fixture project ID, mocked vendor)', () => {
	test('loads the consent bootstrap and the vendor tag exactly once each', async ({ page }) => {
		const vendorRequests: string[] = [];
		page.on('request', (request) => {
			if (request.url().includes('clarity.ms')) vendorRequests.push(request.url());
		});
		await mockClarity(page);
		await page.goto(LANDING);
		await page.waitForLoadState('networkidle');

		// The consent bootstrap is same-origin, loaded once, before the tag.
		const consentScripts = await page.locator('script[src$="clarity-consent.js"]').count();
		expect(consentScripts).toBe(1);

		// The vendor tag is loaded exactly once, asynchronously.
		const tagScripts = await page
			.locator(`script[src="https://www.clarity.ms/tag/${FIXTURE_ID}"]`)
			.count();
		expect(tagScripts).toBe(1);
		const tagAsync = await page
			.locator(`script[src="https://www.clarity.ms/tag/${FIXTURE_ID}"]`)
			.getAttribute('async');
		expect(tagAsync).not.toBeNull();

		// Exactly one request to the vendor tag URL (the mock intercepts it).
		expect(vendorRequests.filter((u) => u.includes('/tag/'))).toHaveLength(1);
	});

	test('defaults ConsentV2 to denied for both categories', async ({ page }) => {
		const getCalls = await mockClarity(page);
		await page.goto(LANDING);
		await page.waitForLoadState('networkidle');

		const calls = await getCalls();
		const consentCalls = calls.filter((c) => c.method === 'consentv2');
		expect(consentCalls.length).toBeGreaterThanOrEqual(1);
		const consent = consentCalls[0].args[0] as Record<string, string>;
		expect(consent.analytics_Storage).toBe('denied');
		expect(consent.ad_Storage).toBe('denied');
		// Consent is never implicitly granted.
		expect(consent.analytics_Storage).not.toBe('granted');
		expect(consent.ad_Storage).not.toBe('granted');
	});

	test('fires install copy events once, with categorical labels only', async ({
		page,
		context
	}) => {
		const isWebKit = test.info().project.name.includes('webkit');
		if (!isWebKit) await context.grantPermissions(['clipboard-read', 'clipboard-write']);
		const getCalls = await mockClarity(page);
		await page.goto(LANDING);

		// Copy the Linux/macOS install command from the hero.
		const group = page.getByRole('group', { name: 'install Linux and macOS command', exact: true });
		await group.getByRole('button', { name: 'Copy install Linux and macOS command' }).click();
		await expect(group.getByText('Copied to clipboard.')).toBeVisible();

		const calls = await getCalls();
		const events = calls.filter((c) => c.method === 'event');
		const installEvents = events.filter((c) => c.args[0] === 'install_command_copy');
		// Exactly one install_command_copy event for one successful copy.
		expect(installEvents).toHaveLength(1);

		// The platform tag is categorical, never the command text.
		const tags = calls.filter((c) => c.method === 'set');
		const platformTag = tags.find((c) => c.args[0] === 'platform');
		expect(platformTag).toBeDefined();
		expect(platformTag!.args[1]).toBe('linux-macos');

		// No event payload contains the command text or any URL.
		for (const call of calls) {
			const serialized = JSON.stringify(call.args);
			expect(serialized).not.toContain('curl');
			expect(serialized).not.toContain('http');
			expect(serialized).not.toContain('install.sh');
		}
	});

	test('fires AI prompt copy event once, without the prompt text', async ({ page, context }) => {
		const isWebKit = test.info().project.name.includes('webkit');
		if (!isWebKit) await context.grantPermissions(['clipboard-read', 'clipboard-write']);
		const getCalls = await mockClarity(page);
		await page.goto(LANDING);

		const group = page.getByRole('group', { name: 'AI agent prompt', exact: true });
		await group.getByRole('button', { name: 'Copy AI agent prompt' }).click();
		await expect(group.getByText('Copied to clipboard.')).toBeVisible();

		const calls = await getCalls();
		const events = calls.filter((c) => c.method === 'event');
		const promptEvents = events.filter((c) => c.args[0] === 'ai_prompt_copy');
		expect(promptEvents).toHaveLength(1);

		// The prompt text never appears in any payload.
		for (const call of calls) {
			expect(JSON.stringify(call.args)).not.toContain('Help me install');
		}
	});

	test('preserves UTM parameters as categorical session tags', async ({ page }) => {
		const getCalls = await mockClarity(page);
		await page.goto(
			`${LANDING}?utm_source=linkedin&utm_medium=social&utm_campaign=launch&utm_content=hero`
		);
		await page.waitForLoadState('networkidle');

		const calls = await getCalls();
		const tags = calls.filter((c) => c.method === 'set');
		const tagMap = new Map(tags.map((c) => [c.args[0], c.args[1]]));
		expect(tagMap.get('utm_source')).toBe('linkedin');
		expect(tagMap.get('utm_medium')).toBe('social');
		expect(tagMap.get('utm_campaign')).toBe('launch');
		expect(tagMap.get('utm_content')).toBe('hero');
	});

	test('widens the CSP only for documented Clarity origins', async ({ page }) => {
		await mockClarity(page);
		await page.goto(LANDING);
		const csp = await page
			.locator('meta[http-equiv="content-security-policy" i]')
			.getAttribute('content');
		expect(csp).not.toBeNull();
		// Script: only the documented tag origin is added.
		expect(csp).toContain('script-src');
		expect(csp).toContain('https://www.clarity.ms');
		// Connect and image: the two documented Clarity endpoints.
		expect(csp).toContain('https://c.clarity.ms');
		// No wildcard, no unsafe-eval, unrelated directives unchanged.
		expect(csp).not.toContain('*');
		expect(csp).not.toContain('unsafe-eval');
		expect(csp).toContain("object-src 'none'");
		expect(csp).toContain("frame-src 'none'");
		expect(csp).toContain("base-uri 'none'");
		expect(csp).toContain("form-action 'none'");
	});

	test('footer discloses audience measurement when analytics is enabled', async ({ page }) => {
		await mockClarity(page);
		await page.goto(LANDING);
		await expect(page.getByText(/Audience measurement/i)).toBeVisible();
		await expect(page.getByText(/disabled by default/i)).toBeVisible();
		await expect(page.getByText(/collects nothing/i)).toHaveCount(0);
	});

	test('page stays usable when the vendor script is blocked', async ({ page }) => {
		// Block all Clarity endpoints (ad blocker simulation).
		await page.route('**/clarity.ms/**', (route) => route.abort());
		await page.goto(LANDING);
		await page.waitForLoadState('networkidle');
		// Content is readable and copy buttons work.
		await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
		await expect(page.getByRole('button', { name: 'Copy setup terminal command' })).toBeVisible();
	});
});
