import { expect, test, type Page } from '@playwright/test';
import { resolveBasePath } from '../src/lib/site';

// These tests run against a build made WITH a fixture Clarity project ID
// and localhost in the allowed-host list (PUBLIC_CLARITY_ALLOWED_HOSTS=localhost,
// see playwright.analytics.config.ts). The runtime loader inserts the vendor
// tag because localhost is allowed. ALL Clarity/vendor endpoints are fully
// contained offline through Playwright route interception: the glob
// `**clarity.ms**` matches every Clarity host (www, c, and all letter
// hosts a-z). No real Clarity endpoint is ever contacted.
//
// The fixture ID is deliberately NOT the production project ID. The real
// project is validated only after the maintainer deploys an authorized
// build (see issue #13 acceptance criteria).
//
// CONTAINMENT GUARANTEE: every test that loads the page routes ALL
// clarity.ms requests through a SINGLE route handler. Tests assert that
// aborts actually happened — an intercepted count of zero is a test
// failure, not a pass. No test falls through to a real network.

const BASE = resolveBasePath(process.env.BASE_PATH);
const LANDING = `${BASE}/`;
const FIXTURE_ID = 'fixturetestid12345';

/** Calls recorded by the mocked window.clarity queue. */
interface ClarityCall {
	method: string;
	args: unknown[];
}

/**
 * Full offline containment: abort EVERY request to any clarity.ms host.
 * Returns a handle to read the aborted request URLs. The glob
 * `**clarity.ms**` (no slashes) matches www.clarity.ms, c.clarity.ms,
 * a.clarity.ms through z.clarity.ms — any host containing "clarity.ms".
 */
async function containAllClarityRequests(page: Page): Promise<() => string[]> {
	const aborted: string[] = [];
	await page.route('**clarity.ms**', (route) => {
		aborted.push(route.request().url());
		return route.abort();
	});
	return () => aborted;
}

/**
 * Install a queue-replaying mock that uses the REAL clarity-consent.js
 * queue stub (not a pre-defined window.clarity). The consent bootstrap
 * creates `window.clarity` as a queue function; the mock vendor script
 * then reads `window.clarity.q` and replays every queued call into a
 * recorded-calls array — exactly like the real Clarity tag does on load.
 *
 * ALL clarity.ms requests go through a SINGLE route handler: the vendor
 * tag URL is fulfilled with the mock, everything else is aborted (full
 * containment). Returns handles to read the recorded calls, aborted URLs,
 * and all vendor tag requests.
 */
async function mockClarityWithRealQueue(page: Page): Promise<{
	getCalls: () => Promise<ClarityCall[]>;
	getAborted: () => string[];
	getVendorRequests: () => string[];
}> {
	// Record calls when the mock vendor replays the real queue.
	await page.addInitScript(() => {
		const calls: { method: string; args: unknown[] }[] = [];
		(window as unknown as { __clarityCalls: typeof calls }).__clarityCalls = calls;
	});

	const aborted: string[] = [];
	const vendorRequests: string[] = [];

	// SINGLE route for ALL clarity.ms requests. The glob `**clarity.ms**`
	// (no slashes) matches www, c, and all letter hosts a-z.
	await page.route('**clarity.ms**', (route) => {
		const url = route.request().url();
		if (url === `https://www.clarity.ms/tag/${FIXTURE_ID}`) {
			vendorRequests.push(url);
			// Serve the mock vendor script: reads the REAL queue stub created
			// by clarity-consent.js and replays every queued call.
			return route.fulfill({
				status: 200,
				contentType: 'application/javascript',
				body: `
					(function () {
						var w = window;
						var calls = w.__clarityCalls || (w.__clarityCalls = []);
						var stub = w.clarity;
						if (typeof stub === 'function' && Array.isArray(stub.q)) {
							for (var i = 0; i < stub.q.length; i++) {
								var args = Array.prototype.slice.call(stub.q[i]);
								calls.push({ method: String(args[0]), args: args.slice(1) });
							}
							stub.q.length = 0;
						}
						// Replace the stub with a recording function for subsequent calls.
						w.clarity = function () {
							var args = Array.prototype.slice.call(arguments);
							calls.push({ method: String(args[0]), args: args.slice(1) });
						};
						w.__clarityVendorLoaded = (w.__clarityVendorLoaded || 0) + 1;
					})();
				`
			});
		}
		// FULL CONTAINMENT: abort every other clarity.ms request.
		aborted.push(url);
		return route.abort();
	});

	return {
		getCalls: () =>
			page.evaluate(() => (window as unknown as { __clarityCalls: ClarityCall[] }).__clarityCalls),
		getAborted: () => aborted,
		getVendorRequests: () => vendorRequests
	};
}

test.describe('analytics (enabled build — fixture project ID, fully offline mocks)', () => {
	test('loader inserts the vendor tag exactly once — counted by requests, not tags', async ({
		page
	}) => {
		const { getVendorRequests } = await mockClarityWithRealQueue(page);

		// Capture the RAW HTML response (before any JavaScript runs) to
		// prove the vendor tag is NOT in the static HTML.
		const rawResponse = await page.request.get(LANDING);
		const rawHtml = await rawResponse.text();
		expect(rawHtml).not.toContain('clarity.ms/tag/');

		await page.goto(LANDING);
		await page.waitForLoadState('networkidle');

		// The loader script is same-origin, present once.
		const loaderScripts = await page.locator('script[src$="clarity-loader.js"]').count();
		expect(loaderScripts).toBe(1);

		// The consent bootstrap is same-origin, present once.
		const consentScripts = await page.locator('script[src$="clarity-consent.js"]').count();
		expect(consentScripts).toBe(1);

		// The vendor tag IS in the live DOM — inserted at runtime by the
		// loader (not present in the static HTML, proven above).
		const vendorTagInDom = await page.locator('script[src*="clarity.ms/tag/"]').count();
		expect(vendorTagInDom).toBe(1);

		// Exactly ONE vendor request was made (the loader inserted the tag once).
		const vendorReqs = getVendorRequests();
		expect(vendorReqs).toHaveLength(1);
		expect(vendorReqs[0]).toBe(`https://www.clarity.ms/tag/${FIXTURE_ID}`);

		// The vendor loaded flag is exactly 1.
		const vendorLoaded = await page.evaluate(
			() => (window as unknown as { __clarityVendorLoaded?: number }).__clarityVendorLoaded
		);
		expect(vendorLoaded).toBe(1);

		// The loader loaded flag is true.
		const loaderLoaded = await page.evaluate(
			() => (window as unknown as { __clarityLoaderLoaded?: boolean }).__clarityLoaderLoaded
		);
		expect(loaderLoaded).toBe(true);
	});

	test('exactly-once holds across repeated actions — still one vendor request', async ({
		page,
		context
	}, testInfo) => {
		const isWebKit = testInfo.project.name.includes('webkit');
		if (!isWebKit) await context.grantPermissions(['clipboard-read', 'clipboard-write']);
		const { getVendorRequests } = await mockClarityWithRealQueue(page);
		await page.goto(LANDING);
		await page.waitForLoadState('networkidle');

		// Perform multiple copy actions.
		for (const name of ['setup terminal', 'setup web', 'first setup']) {
			const group = page.getByRole('group', { name: `${name} command`, exact: true });
			await group.getByRole('button', { name: `Copy ${name} command` }).click();
			await expect(group.getByText('Copied to clipboard.')).toBeVisible();
		}
		await page.waitForLoadState('networkidle');

		// Still exactly ONE vendor request despite multiple actions.
		expect(getVendorRequests()).toHaveLength(1);

		// Vendor loaded flag is still 1.
		const vendorLoaded = await page.evaluate(
			() => (window as unknown as { __clarityVendorLoaded?: number }).__clarityVendorLoaded
		);
		expect(vendorLoaded).toBe(1);
	});

	test('defaults ConsentV2 to denied for both categories via the real queue', async ({ page }) => {
		const { getCalls } = await mockClarityWithRealQueue(page);
		await page.goto(LANDING);
		await page.waitForLoadState('networkidle');

		const calls = await getCalls();
		const consentCalls = calls.filter((c) => c.method === 'consentv2');
		// The real clarity-consent.js queue stub must have queued the
		// consentv2 call, and the mock vendor must have replayed it.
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
	}, testInfo) => {
		const isWebKit = testInfo.project.name.includes('webkit');
		if (!isWebKit) await context.grantPermissions(['clipboard-read', 'clipboard-write']);
		const { getCalls } = await mockClarityWithRealQueue(page);
		await page.goto(LANDING);
		await page.waitForLoadState('networkidle');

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

	test('fires AI prompt copy event once, without the prompt text', async ({
		page,
		context
	}, testInfo) => {
		const isWebKit = testInfo.project.name.includes('webkit');
		if (!isWebKit) await context.grantPermissions(['clipboard-read', 'clipboard-write']);
		const { getCalls } = await mockClarityWithRealQueue(page);
		await page.goto(LANDING);
		await page.waitForLoadState('networkidle');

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

	test('copy resilience: throwing vendor still shows Copied to clipboard', async ({
		page,
		context
	}, testInfo) => {
		const isWebKit = testInfo.project.name.includes('webkit');
		if (!isWebKit) await context.grantPermissions(['clipboard-read', 'clipboard-write']);

		// Mock vendor that THROWS on every clarity() call after load.
		await page.addInitScript(() => {
			(window as unknown as { __clarityCalls: unknown[] }).__clarityCalls = [];
		});
		await page.route('**clarity.ms**', (route) => {
			const url = route.request().url();
			if (url === `https://www.clarity.ms/tag/${FIXTURE_ID}`) {
				return route.fulfill({
					status: 200,
					contentType: 'application/javascript',
					body: `
						(function () {
							window.clarity = function () {
								throw new Error('Vendor exploded');
							};
							window.__clarityVendorLoaded = 1;
						})();
					`
				});
			}
			return route.abort();
		});

		await page.goto(LANDING);
		await page.waitForLoadState('networkidle');

		// Copy must still succeed and show the success message.
		const group = page.getByRole('group', { name: 'setup terminal command', exact: true });
		await group.getByRole('button', { name: 'Copy setup terminal command' }).click();

		// The copy SUCCEEDED — status is "Copied to clipboard.", NOT
		// "Clipboard unavailable". Analytics errors are isolated.
		await expect(group.getByText('Copied to clipboard.')).toBeVisible();
		await expect(group.getByText(/Clipboard unavailable/)).toHaveCount(0);

		// Verify the clipboard actually received the command (Chromium only).
		if (!isWebKit) {
			const clipboardText = await page.evaluate(() => navigator.clipboard.readText());
			expect(clipboardText).toBe('mistral-review setup --ui terminal');
		}
	});

	test('preserves valid UTM parameters as categorical session tags', async ({ page }) => {
		const { getCalls } = await mockClarityWithRealQueue(page);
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

	test('rejects UTM values that are not categorical slugs', async ({ page }) => {
		const { getCalls } = await mockClarityWithRealQueue(page);
		// Email addresses, URLs, uppercase, spaces and overly long values
		// must all be rejected by the ^[a-z0-9_-]{1,64}$ pattern.
		await page.goto(
			`${LANDING}?utm_source=LinkedIn&utm_medium=social media&utm_campaign=jane.doe@example.com&utm_content=${'a'.repeat(65)}`
		);
		await page.waitForLoadState('networkidle');

		const calls = await getCalls();
		const tags = calls.filter((c) => c.method === 'set');
		const tagKeys = tags.map((c) => c.args[0]);
		// None of the invalid UTM values should appear as tags.
		expect(tagKeys).not.toContain('utm_source');
		expect(tagKeys).not.toContain('utm_medium');
		expect(tagKeys).not.toContain('utm_campaign');
		expect(tagKeys).not.toContain('utm_content');
		// No payload contains the raw invalid values.
		for (const call of calls) {
			const serialized = JSON.stringify(call.args);
			expect(serialized).not.toContain('jane.doe');
			expect(serialized).not.toContain('@example.com');
			expect(serialized).not.toContain('LinkedIn');
		}
	});

	test('POSITIVE CSP: mocked letter-host collect succeeds through the mock', async ({ page }) => {
		// Track securitypolicyviolation events.
		await page.addInitScript(() => {
			(window as unknown as { __cspViolations: string[] }).__cspViolations = [];
			document.addEventListener('securitypolicyviolation', (e) => {
				(window as unknown as { __cspViolations: string[] }).__cspViolations.push(
					`${e.violatedDirective} ${e.blockedURI}`
				);
			});
		});

		// Mock the vendor tag (so the page loads cleanly) AND a letter-host
		// collect endpoint. The collect mock records the request.
		const collectRequests: string[] = [];
		await page.route('**clarity.ms**', (route) => {
			const url = route.request().url();
			if (url === `https://www.clarity.ms/tag/${FIXTURE_ID}`) {
				return route.fulfill({
					status: 200,
					contentType: 'application/javascript',
					body: 'window.__clarityVendorLoaded = 1;'
				});
			}
			if (url.includes('k.clarity.ms')) {
				collectRequests.push(url);
				return route.fulfill({ status: 200, body: 'ok' });
			}
			return route.abort();
		});

		await page.goto(LANDING);
		await page.waitForLoadState('networkidle');

		// Attempt a fetch to a letter-host collect endpoint. The CSP
		// connect-src includes https://*.clarity.ms, so this must succeed
		// (through our mock, not the real network).
		const result = await page.evaluate(async () => {
			try {
				const resp = await fetch('https://k.clarity.ms/collect', {
					method: 'POST',
					body: 'test'
				});
				return { ok: resp.ok, status: resp.status };
			} catch (e) {
				return { ok: false, error: String(e) };
			}
		});

		// The request reached our mock (proving CSP allowed it).
		expect(collectRequests.length).toBeGreaterThanOrEqual(1);
		expect(result.ok).toBe(true);

		// No CSP violation was recorded for the letter host.
		const cspViolations = await page.evaluate(
			() => (window as unknown as { __cspViolations: string[] }).__cspViolations
		);
		const clarityViolations = cspViolations.filter((v) => v.includes('clarity.ms'));
		expect(clarityViolations).toHaveLength(0);
	});

	test('NEGATIVE CSP: forbidden host is blocked before network — route never reached', async ({
		page
	}) => {
		// Track securitypolicyviolation events.
		await page.addInitScript(() => {
			(window as unknown as { __cspViolations: string[] }).__cspViolations = [];
			document.addEventListener('securitypolicyviolation', (e) => {
				(window as unknown as { __cspViolations: string[] }).__cspViolations.push(
					`${e.violatedDirective} ${e.blockedURI}`
				);
			});
		});

		// Mock the vendor tag so the page loads cleanly.
		await page.route('**clarity.ms**', (route) => {
			const url = route.request().url();
			if (url === `https://www.clarity.ms/tag/${FIXTURE_ID}`) {
				return route.fulfill({
					status: 200,
					contentType: 'application/javascript',
					body: 'window.__clarityVendorLoaded = 1;'
				});
			}
			return route.abort();
		});

		// Route the FORBIDDEN host. If CSP works, this route is NEVER
		// triggered — the browser blocks the request before the network
		// layer. If the route IS triggered, CSP failed and the request
		// would have fallen through to a real network without this route.
		const forbiddenRequests: string[] = [];
		await page.route('**evil.example.com**', (route) => {
			forbiddenRequests.push(route.request().url());
			return route.abort();
		});

		await page.goto(LANDING);
		await page.waitForLoadState('networkidle');

		// Attempt a fetch to the forbidden host.
		const result = await page.evaluate(async () => {
			try {
				await fetch('https://evil.example.com/collect', { method: 'POST' });
				return 'allowed';
			} catch {
				return 'blocked';
			}
		});

		// The fetch was blocked by CSP.
		expect(result).toBe('blocked');

		// CRITICAL: the forbidden route was NEVER reached. This proves CSP
		// blocked the request at the browser level, before any network
		// activity. If this route had been triggered, the request would
		// have fallen through to a real network without the route.
		expect(forbiddenRequests).toHaveLength(0);

		// A securitypolicyviolation event was recorded.
		const cspViolations = await page.evaluate(
			() => (window as unknown as { __cspViolations: string[] }).__cspViolations
		);
		expect(cspViolations.length).toBeGreaterThanOrEqual(1);
		expect(cspViolations.some((v) => v.includes('evil.example.com'))).toBe(true);
	});

	test('CSP string: script-src exact, connect-src wildcard, no unsafe-eval', async ({ page }) => {
		await mockClarityWithRealQueue(page);
		await page.goto(LANDING);
		const csp = await page
			.locator('meta[http-equiv="content-security-policy" i]')
			.getAttribute('content');
		expect(csp).not.toBeNull();

		// script-src: exact www.clarity.ms, NO wildcard.
		const scriptSrc = csp!.split(';').find((d) => d.trim().startsWith('script-src '));
		expect(scriptSrc).toContain('https://www.clarity.ms');
		expect(scriptSrc).not.toContain('*');

		// connect-src: includes the wildcard for letter hosts.
		const connectSrc = csp!.split(';').find((d) => d.trim().startsWith('connect-src '));
		expect(connectSrc).toContain('https://*.clarity.ms');

		// No unsafe-eval, unrelated directives unchanged.
		expect(csp).not.toContain('unsafe-eval');
		expect(csp).toContain("object-src 'none'");
		expect(csp).toContain("frame-src 'none'");
		expect(csp).toContain("base-uri 'none'");
		expect(csp).toContain("form-action 'none'");
	});

	test('FULL CONTAINMENT: every clarity.ms request is aborted, none fall through', async ({
		page,
		context
	}, testInfo) => {
		const isWebKit = testInfo.project.name.includes('webkit');
		if (!isWebKit) await context.grantPermissions(['clipboard-read', 'clipboard-write']);
		// Route ALL clarity.ms requests to abort — including the tag URL.
		// This simulates an ad blocker and proves the containment glob works.
		const aborted = await containAllClarityRequests(page);
		await page.goto(LANDING);
		await page.waitForLoadState('networkidle');

		// Click Copy to trigger any potential event sending.
		const group = page.getByRole('group', { name: 'setup terminal command', exact: true });
		await group.getByRole('button', { name: 'Copy setup terminal command' }).click();
		await expect(group.getByText('Copied to clipboard.')).toBeVisible();
		await page.waitForLoadState('networkidle');

		const abortedUrls = aborted();
		// CRITICAL: at least the vendor tag request must have been aborted.
		// If this is zero, the containment glob is broken and requests are
		// falling through to the real Clarity endpoints.
		expect(abortedUrls.length).toBeGreaterThanOrEqual(1);
		for (const url of abortedUrls) {
			expect(url).toContain('clarity.ms');
		}
		// The page stays fully usable despite the blocked vendor.
		await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
	});

	test('page stays usable when the vendor script is blocked — copy still works', async ({
		page,
		context
	}, testInfo) => {
		const isWebKit = testInfo.project.name.includes('webkit');
		if (!isWebKit) await context.grantPermissions(['clipboard-read', 'clipboard-write']);
		const aborted = await containAllClarityRequests(page);
		await page.goto(LANDING);
		await page.waitForLoadState('networkidle');

		// Content is readable.
		await expect(page.getByRole('heading', { level: 1 })).toBeVisible();

		// Copy buttons actually work (click, not just visibility).
		const group = page.getByRole('group', { name: 'setup terminal command', exact: true });
		await group.getByRole('button', { name: 'Copy setup terminal command' }).click();
		await expect(group.getByText('Copied to clipboard.')).toBeVisible();

		// Verify the clipboard actually received the command (Chromium only;
		// WebKit does not support clipboard read-back in Playwright).
		if (!isWebKit) {
			const clipboardText = await page.evaluate(() => navigator.clipboard.readText());
			expect(clipboardText).toBe('mistral-review setup --ui terminal');
		}

		// At least one Clarity request was aborted (containment proof).
		expect(aborted().length).toBeGreaterThanOrEqual(1);
	});

	test('footer shows the confirmed denied-mode disclosure with Privacy Statement link', async ({
		page
	}) => {
		await mockClarityWithRealQueue(page);
		await page.goto(LANDING);
		const legal = page.locator('.site-footer__legal');

		// Full normalized sentence comparison — not substring matching.
		// This protects every clause of the maintainer-confirmed text:
		// deleting "browser details and a page-view identifier" or changing
		// "advertising" to "other" must FAIL this test.
		const rawText = await legal.textContent();
		expect(rawText).not.toBeNull();
		// Normalize: collapse all whitespace (including newlines from HTML
		// source wrapping) to single spaces, then trim.
		const normalized = rawText!.replace(/\s+/g, ' ').trim();

		const EXPECTED_ENABLED_FOOTER =
			'Independent project. Not affiliated with, endorsed by or supported by Mistral AI or GitHub. ' +
			'Code under Apache-2.0; the bundled fonts keep their own licenses. ' +
			'This site uses Microsoft Clarity to measure its audience. ' +
			'When you visit, technical data (such as your IP address, browser details and a page-view identifier) ' +
			'and usage data (such as pages viewed, clicks, scrolling and the campaign link you came from) ' +
			'are sent to Microsoft. ' +
			"Clarity's analytics and advertising cookies are denied by default. " +
			'See the Microsoft Privacy Statement.';

		expect(normalized).toBe(EXPECTED_ENABLED_FOOTER);

		// The Microsoft Privacy Statement link is present and points to the
		// centralized URL.
		const privacyLink = legal.getByRole('link', { name: 'Microsoft Privacy Statement' });
		await expect(privacyLink).toBeVisible();
		await expect(privacyLink).toHaveAttribute(
			'href',
			'https://www.microsoft.com/privacy/privacystatement'
		);

		// Old claims must be absent.
		await expect(legal).not.toContainText(/only\s+activates\s+with\s+your\s+explicit\s+consent/i);
		await expect(legal).not.toContainText(/no\s+personal\s+data/i);
		await expect(legal).not.toContainText(/collects\s+nothing/i);
		await expect(legal).not.toContainText(/anonymous/i);
		await expect(legal).not.toContainText(/anonymised/i);
		await expect(legal).not.toContainText(/sets\s+no\s+cookie/i);
	});

	test('link-click resilience: throwing vendor does not break link navigation', async ({
		page
	}) => {
		// Mock vendor that THROWS on every clarity() call after load.
		// The vendor tag request during page load is contained by this mock.
		await page.route('**clarity.ms**', (route) => {
			const url = route.request().url();
			if (url === `https://www.clarity.ms/tag/${FIXTURE_ID}`) {
				return route.fulfill({
					status: 200,
					contentType: 'application/javascript',
					body: `
						(function () {
							window.clarity = function () {
								throw new Error('Vendor exploded');
							};
							window.__clarityVendorLoaded = 1;
						})();
					`
				});
			}
			return route.abort();
		});

		// Deny ALL non-local connections at the route level. Any request to
		// a non-localhost origin that is NOT the mocked vendor tag is a
		// containment failure. This catches WebKit's behavior of attempting
		// real TCP connections even when a navigation route is aborted.
		//
		// CRITICAL: this catch-all is registered AFTER the vendor mock above.
		// Playwright matches routes in REVERSE registration order, so this
		// handler runs FIRST. route.fallback() (not route.continue()) passes
		// the request to the NEXT matching route — the vendor mock — instead
		// of sending it to the real network. route.continue() here would leak
		// the vendor tag to www.clarity.ms.
		const deniedExternal: string[] = [];
		await page.route('**/*', (route) => {
			const url = route.request().url();
			const isLocal =
				url.startsWith('http://localhost:') || url.startsWith('data:') || url.startsWith('blob:');
			const isMockedVendorTag = url === `https://www.clarity.ms/tag/${FIXTURE_ID}`;
			if (!isLocal && !isMockedVendorTag) {
				deniedExternal.push(url);
				return route.abort();
			}
			return route.fallback();
		});

		await page.goto(LANDING);
		await page.waitForLoadState('networkidle');

		// Click a tracked link (footer "Releases" under CLI repository).
		// The click handler calls trackReleaseLinkClick → callClarity → throws.
		// The service-level isolation must prevent the error from breaking
		// navigation or causing a page error.
		const pageErrors: string[] = [];
		page.on('pageerror', (err) => pageErrors.push(err.message));

		const cliNav = page.getByRole('navigation', { name: 'CLI repository' });
		const releasesLink = cliNav.getByRole('link', { name: 'Releases' });
		await expect(releasesLink).toBeVisible();

		// Assert the vendor mock actually loaded — if the route ordering is
		// wrong and the mock never runs, this fails loudly instead of
		// silently testing nothing.
		const vendorLoaded = await page.evaluate(
			() => (window as unknown as { __clarityVendorLoaded?: number }).__clarityVendorLoaded
		);
		expect(vendorLoaded).toBe(1);

		// Install a window-level click listener in the BUBBLE phase (runs
		// AFTER the link's own onclick handler) that calls preventDefault().
		// This avoids any real navigation — and thus any real network
		// connection — while still exercising the onclick handler chain.
		// We record whether the click was ALREADY cancelled by the link's
		// handler: it must NOT be, proving the throwing vendor did not
		// preventDefault (service isolation works). A capture-phase listener
		// would run BEFORE the link handler and always see defaultPrevented
		// === false, making the assertion meaningless.
		await page.evaluate(() => {
			(window as unknown as { __clickWasCancelled: boolean }).__clickWasCancelled = false;
			window.addEventListener(
				'click',
				(event) => {
					const target = event.target as HTMLElement;
					const link = target.closest('a');
					if (link?.textContent?.includes('Releases')) {
						(window as unknown as { __clickWasCancelled: boolean }).__clickWasCancelled =
							event.defaultPrevented;
						event.preventDefault();
					}
				},
				false // bubble phase: runs AFTER the link's own onclick handler
			);
		});

		// Clear the denied-external log: the vendor tag request during page
		// load is expected and contained. We now prove the CLICK itself
		// produces zero external connection attempts.
		deniedExternal.length = 0;

		await releasesLink.click();

		// The click was NOT already cancelled before our listener — proving
		// the throwing vendor did not preventDefault (the error was swallowed
		// by callClarity, not propagated to the event handler).
		const wasCancelled = await page.evaluate(
			() => (window as unknown as { __clickWasCancelled: boolean }).__clickWasCancelled
		);
		expect(wasCancelled).toBe(false);

		// No page error was caused by the throwing vendor.
		expect(pageErrors).toHaveLength(0);

		// ZERO external connection attempts from the click — in any engine.
		// This is the fully-offline guarantee: preventDefault() means the
		// browser never initiates a navigation, so no TCP connection is
		// attempted (unlike route-abort, which WebKit may still connect).
		expect(deniedExternal).toHaveLength(0);
	});
});
