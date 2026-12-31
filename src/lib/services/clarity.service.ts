/**
 * Centralized, typed Microsoft Clarity event helper.
 *
 * Analogous to the Boldify `clarity.service.ts` pattern referenced in
 * issue #13: semantic events are defined here, once, and components call
 * the typed helpers instead of invoking `window.clarity` directly.
 *
 * Privacy rules enforced by this module:
 * - Every event name and label is a safe categorical constant. Command
 *   contents, key values, URLs carrying secrets, typed user input and
 *   personal data are never sent: helpers take categorical parameters
 *   (platform, CTA location, document name), never raw values.
 * - A copied command or a clicked download link is NOT an installation:
 *   event names describe the interaction (`*_copy`, `*_click`), never a
 *   conversion the site cannot verify.
 * - When analytics is disabled (no project ID at build time) or the
 *   vendor script is blocked, every helper is a no-op.
 * - Consent defaults to denied (ConsentV2, see static/clarity-consent.js);
 *   nothing here grants consent implicitly.
 */

import { browser } from '$app/env';
import { analyticsEnabled, clarityAllowedHosts } from '#lib/analytics.ts';

/** Semantic event names. Categorical constants only — never dynamic values. */
export type ClarityEventName =
	| 'install_command_copy'
	| 'ai_prompt_copy'
	| 'setup_command_copy'
	| 'setup_guide_click'
	| 'source_link_click'
	| 'release_link_click'
	| 'doc_link_click';

/** Safe categorical label keys. Values are enum-like constants, never raw input. */
export type ClarityTagKey =
	| 'platform'
	| 'command'
	| 'cta_location'
	| 'release_target'
	| 'doc'
	| 'utm_source'
	| 'utm_medium'
	| 'utm_campaign'
	| 'utm_content';

/** Categorical setup/lifecycle command names. Literal union, never raw command text. */
export type SetupCommandName =
	'setup' | 'setup-terminal' | 'setup-web' | 'self-update' | 'update' | 'doctor' | 'uninstall';

/** Categorical documentation names. Literal union, never URLs. */
export type DocName =
	'configuration' | 'update' | 'doctor' | 'uninstall' | 'cli-quickstart' | 'api-keys';

/** Minimal signature of the Clarity queue / vendor function. */
type ClarityFunction = (...args: unknown[]) => void;

declare global {
	interface Window {
		clarity?: ClarityFunction & { q?: unknown[][] };
	}
}

/**
 * Hostname guard: only allowed hosts (production domains by default,
 * overridable at build time for tests) may send analytics. localhost,
 * preview deployments and any other origin must never reach the production
 * Clarity project, even when the build embeds the project ID. This is a
 * runtime guard on top of the maintainer-controlled build-time enablement —
 * the issue forbids development/preview/test traffic to production.
 */
function isAllowedHost(): boolean {
	if (!browser) return false;
	return clarityAllowedHosts.includes(window.location.hostname);
}

function getClarity(): ClarityFunction | undefined {
	if (!browser || !analyticsEnabled) return undefined;
	if (!isAllowedHost()) return undefined;
	if (typeof window.clarity !== 'function') return undefined;
	return window.clarity;
}

/**
 * Invoke the Clarity vendor function with full error isolation.
 *
 * A throwing or misbehaving vendor (blocked script, ad-blocker shim,
 * network failure) must NEVER break the caller's UX — copy feedback,
 * link navigation, page rendering. Every public helper in this module
 * goes through this wrapper, so the isolation covers copy events, link
 * clicks, UTM tags and consent calls uniformly.
 */
function callClarity(...args: unknown[]): void {
	const clarity = getClarity();
	if (!clarity) return;
	try {
		clarity(...args);
	} catch {
		// Vendor error is silent: analytics must never affect the page.
	}
}

/** Push a semantic event. No-op when analytics is disabled or blocked. */
export function trackEvent(name: ClarityEventName): void {
	callClarity('event', name);
}

/** Set a categorical session tag. No-op when analytics is disabled or blocked. */
export function setTag(key: ClarityTagKey, value: string): void {
	callClarity('set', key, value);
}

/**
 * Update ConsentV2 signals. The confirmed model is cookieless denied mode:
 * both categories default to denied on every visit. This helper can record a
 * changed signal if the maintainer later adds a consent mechanism, but no
 * visitor banner or explicit opt-in is part of the current model. Consent is
 * never implicitly GRANTED — the default-denied call is not a visitor's
 * explicit choice.
 */
export function setConsent(analytics: 'granted' | 'denied', ads: 'granted' | 'denied'): void {
	callClarity('consentv2', { analytics_Storage: analytics, ad_Storage: ads });
}

/** Install command copied. `platform` identifies the OS family, not the command text. */
export function trackInstallCommandCopy(platform: 'linux-macos' | 'windows'): void {
	setTag('platform', platform);
	trackEvent('install_command_copy');
}

/** AI-agent install prompt copied. Carries no prompt text. */
export function trackAiPromptCopy(): void {
	trackEvent('ai_prompt_copy');
}

/**
 * Setup/lifecycle command copied (setup, update, doctor, uninstall…).
 * `command` is the categorical command name, never the command line.
 */
export function trackSetupCommandCopy(command: SetupCommandName): void {
	setTag('command', command);
	trackEvent('setup_command_copy');
}

/** Setup guide (provisioning docs) link clicked. */
export function trackSetupGuideClick(): void {
	trackEvent('setup_guide_click');
}

/**
 * Source code link clicked. `location` is the categorical CTA placement
 * (hero, header, footer), never a URL.
 */
export function trackSourceLinkClick(location: 'hero' | 'header' | 'footer'): void {
	setTag('cta_location', location);
	trackEvent('source_link_click');
}

/** Release/download link clicked. `target` is `cli` or `workflow`. */
export function trackReleaseLinkClick(target: 'cli' | 'workflow'): void {
	setTag('release_target', target);
	trackEvent('release_link_click');
}

/** Documentation link clicked. `doc` is a categorical document name. */
export function trackDocLinkClick(doc: DocName): void {
	setTag('doc', doc);
	trackEvent('doc_link_click');
}

/**
 * Preserve UTM parameters (source, medium, campaign, content) as Clarity
 * session tags so social posts can be correlated with aggregated visits.
 * Only the four documented categorical parameters are read; any other query
 * parameter is ignored.
 *
 * Values must match ^[a-z0-9_-]{1,64}$ — a short categorical slug. Anything
 * else (emails, URLs, free text, personal data) is rejected and never sent.
 * This prevents raw UTM values from leaking personal identifiers into
 * analytics payloads.
 */
const UTM_VALUE_PATTERN = /^[a-z0-9_-]{1,64}$/;

export function preserveUtmParameters(search: string): void {
	if (!analyticsEnabled) return;
	const params = new URLSearchParams(search);
	const mapping = {
		utm_source: 'utm_source',
		utm_medium: 'utm_medium',
		utm_campaign: 'utm_campaign',
		utm_content: 'utm_content'
	} as const;
	for (const [param, tag] of Object.entries(mapping)) {
		const value = params.get(param);
		if (value && UTM_VALUE_PATTERN.test(value)) {
			setTag(tag, value);
		}
		// Values that don't match the categorical slug pattern are silently
		// dropped: never forwarded to the vendor.
	}
}
