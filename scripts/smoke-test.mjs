#!/usr/bin/env node
/**
 * Smoke-test the deployed site over HTTP: the home page must respond with a
 * 2xx status and an HTML content type, contain the expected text and, when
 * requested, declare the expected canonical URL.
 *
 * Usage:
 *   node scripts/smoke-test.mjs --url https://mistral-review.com/
 *     [--expect-canonical https://mistral-review.com/]
 *     [--expect-text "Mistral Review"] [--retries 5] [--timeout-ms 10000]
 *     [--retry-delay-ms 2000] [--retry-max-delay-ms 30000]
 *
 * Retries with an exponential backoff (base --retry-delay-ms, doubled after
 * each failure, capped at --retry-max-delay-ms), so it can run immediately
 * after a deployment — including the first one, where DNS propagation and
 * managed TLS certificate issuance can take minutes — or against a locally
 * started preview server. The total wait is bounded by --retries and the
 * delay cap. Exits non-zero on failure so the deployment workflow fails
 * safely.
 */
const USAGE =
	'Usage: node scripts/smoke-test.mjs --url <url> [--expect-canonical <url>] [--expect-text <text>] [--retries <n>] [--timeout-ms <ms>] [--retry-delay-ms <ms>] [--retry-max-delay-ms <ms>]';

function fail(message) {
	console.error(`smoke-test: error: ${message}`);
	console.error(USAGE);
	process.exit(1);
}

function parseArgs(argv) {
	const args = {
		expectText: 'Mistral Review',
		retries: 5,
		timeoutMs: 10_000,
		retryDelayMs: 2000,
		retryMaxDelayMs: 30_000
	};
	for (let i = 0; i < argv.length; i++) {
		const arg = argv[i];
		if (arg.startsWith('--')) {
			const key = arg.slice(2);
			const value = argv[++i];
			if (value === undefined) fail(`missing value for ${arg}`);
			if (key === 'url') args.url = value;
			else if (key === 'expect-canonical') args.expectCanonical = value;
			else if (key === 'expect-text') args.expectText = value;
			else if (key === 'retries') args.retries = Number(value);
			else if (key === 'timeout-ms') args.timeoutMs = Number(value);
			else if (key === 'retry-delay-ms') args.retryDelayMs = Number(value);
			else if (key === 'retry-max-delay-ms') args.retryMaxDelayMs = Number(value);
			else fail(`unknown option ${arg}`);
		} else fail(`unexpected argument ${arg}`);
	}
	return args;
}

const args = parseArgs(process.argv.slice(2));

if (!args.url) fail('missing required --url');
let url;
try {
	url = new URL(args.url);
} catch {
	fail(`invalid URL "${args.url}"`);
}
if (url.protocol !== 'https:' && url.protocol !== 'http:') {
	fail(`unsupported protocol in "${args.url}": expected http(s)`);
}
if (!Number.isInteger(args.retries) || args.retries < 1) fail('--retries must be >= 1');
if (!Number.isFinite(args.timeoutMs) || args.timeoutMs <= 0) fail('--timeout-ms must be > 0');
if (!Number.isFinite(args.retryDelayMs) || args.retryDelayMs <= 0) {
	fail('--retry-delay-ms must be > 0');
}
if (!Number.isFinite(args.retryMaxDelayMs) || args.retryMaxDelayMs <= 0) {
	fail('--retry-max-delay-ms must be > 0');
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const failures = [];

for (let attempt = 1; attempt <= args.retries; attempt++) {
	try {
		const response = await fetch(url, {
			redirect: 'follow',
			signal: AbortSignal.timeout(args.timeoutMs)
		});
		const contentType = response.headers.get('content-type') ?? '';
		const body = await response.text();
		const problems = [];
		if (!response.ok) problems.push(`HTTP status ${response.status}`);
		if (!contentType.includes('text/html')) problems.push(`content-type "${contentType}"`);
		if (!body.includes(args.expectText)) problems.push(`missing text "${args.expectText}"`);
		if (args.expectCanonical) {
			if (!body.includes('rel="canonical"')) problems.push('no canonical link');
			else if (!body.includes(args.expectCanonical)) {
				problems.push(`canonical is not "${args.expectCanonical}"`);
			}
		}
		if (problems.length === 0) {
			console.log(
				`smoke-test: OK on attempt ${attempt}/${args.retries}: ${url} serves HTML ` +
					`with "${args.expectText}"` +
					(args.expectCanonical ? ` and canonical ${args.expectCanonical}` : '') +
					'.'
			);
			process.exit(0);
		}
		failures.push(`attempt ${attempt}: ${problems.join(', ')}`);
	} catch (error) {
		failures.push(`attempt ${attempt}: ${error.message}`);
	}
	if (attempt < args.retries) {
		// Exponential backoff, capped: 1x, 2x, 4x, ... times the base delay,
		// never above --retry-max-delay-ms. Bounded by --retries.
		const delay = Math.min(args.retryDelayMs * 2 ** (attempt - 1), args.retryMaxDelayMs);
		await sleep(delay);
	}
}

console.error(`smoke-test: error: ${url} did not pass after ${args.retries} attempts:`);
for (const failure of failures) console.error(`  - ${failure}`);
process.exit(1);
