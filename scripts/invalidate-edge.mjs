#!/usr/bin/env node
/**
 * Invalidate the Scaleway Edge Services cache of a pipeline, using the
 * official Scaleway API (verified against the public documentation at
 * https://www.scaleway.com/en/developers/api/edge-services/purge-requests):
 *
 *   POST https://api.scaleway.com/edge-services/v1beta1/purge-requests
 *   Headers: X-Auth-Token: <Scaleway secret key>, Content-Type: application/json
 *   Body:    { "pipeline_id": "<uuid>", "all": true }
 *          or { "pipeline_id": "<uuid>", "assets": ["/path", ...] }
 *
 * The equivalent official CLI command is:
 *   scw edge-services purge-request create pipeline-id=<uuid> all=true
 *
 * With --wait, the script then polls the official status endpoint
 *   GET https://api.scaleway.com/edge-services/v1beta1/purge-requests/<id>
 * until the purge request reaches status "done" (exit 0), "error" (exit 1
 * immediately) or the bounded --wait-timeout-ms is exceeded (exit 1), so the
 * smoke tests only run once the cache is actually invalidated.
 *
 * Usage:
 *   node scripts/invalidate-edge.mjs --pipeline-id <uuid> (--all | --assets a,b)
 *     [--api-url <url>] [--dry-run]
 *     [--wait] [--wait-interval-ms <ms>] [--wait-timeout-ms <ms>]
 *
 * The Scaleway secret key is read from the SCW_SECRET_KEY environment
 * variable. --dry-run prints the request without sending it: the offline
 * simulation run by CI and local verification. Any API error exits non-zero
 * so the deployment workflow fails safely.
 */
const DEFAULT_API_URL = 'https://api.scaleway.com/edge-services/v1beta1/purge-requests';
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const USAGE =
	'Usage: node scripts/invalidate-edge.mjs --pipeline-id <uuid> (--all | --assets <path,path>) [--api-url <url>] [--dry-run] [--wait] [--wait-interval-ms <ms>] [--wait-timeout-ms <ms>]';

function fail(message) {
	console.error(`invalidate-edge: error: ${message}`);
	console.error(USAGE);
	process.exit(1);
}

function parseArgs(argv) {
	const args = {
		apiUrl: DEFAULT_API_URL,
		dryRun: false,
		all: false,
		assets: null,
		wait: false,
		waitIntervalMs: 5000,
		waitTimeoutMs: 300_000
	};
	for (let i = 0; i < argv.length; i++) {
		const arg = argv[i];
		if (arg === '--dry-run') args.dryRun = true;
		else if (arg === '--all') args.all = true;
		else if (arg === '--wait') args.wait = true;
		else if (arg.startsWith('--')) {
			const key = arg.slice(2);
			const value = argv[++i];
			if (value === undefined) fail(`missing value for ${arg}`);
			if (key === 'pipeline-id') args.pipelineId = value;
			else if (key === 'assets') args.assets = value;
			else if (key === 'api-url') args.apiUrl = value;
			else if (key === 'wait-interval-ms') args.waitIntervalMs = Number(value);
			else if (key === 'wait-timeout-ms') args.waitTimeoutMs = Number(value);
			else fail(`unknown option ${arg}`);
		} else fail(`unexpected argument ${arg}`);
	}
	return args;
}

const args = parseArgs(process.argv.slice(2));

if (!args.pipelineId) fail('missing required --pipeline-id');
if (!UUID_PATTERN.test(args.pipelineId)) {
	fail(`invalid pipeline id "${args.pipelineId}": expected a UUID`);
}
if (args.all && args.assets) fail('--all and --assets are mutually exclusive');
if (!args.all && !args.assets) fail('specify either --all or --assets <path,path>');
if (!Number.isFinite(args.waitIntervalMs) || args.waitIntervalMs <= 0) {
	fail('--wait-interval-ms must be > 0');
}
if (!Number.isFinite(args.waitTimeoutMs) || args.waitTimeoutMs <= 0) {
	fail('--wait-timeout-ms must be > 0');
}

const body = { pipeline_id: args.pipelineId };
if (args.all) body.all = true;
else
	body.assets = args.assets
		.split(',')
		.map((asset) => asset.trim())
		.filter(Boolean);
if (Array.isArray(body.assets) && body.assets.length === 0) fail('--assets lists no path');

if (args.dryRun) {
	console.log('invalidate-edge: dry-run, request NOT sent:');
	console.log(`POST ${args.apiUrl}`);
	console.log('X-Auth-Token: *** (from SCW_SECRET_KEY)');
	console.log('Content-Type: application/json');
	console.log(JSON.stringify(body, null, 2));
	if (args.wait) {
		console.log(
			`invalidate-edge: dry-run, would then poll GET ${args.apiUrl}/<purge-id> every ` +
				`${args.waitIntervalMs} ms up to ${args.waitTimeoutMs} ms until status "done".`
		);
	}
	console.log('invalidate-edge: dry-run complete, no cache was purged.');
	process.exit(0);
}

const token = process.env.SCW_SECRET_KEY;
if (!token) fail('SCW_SECRET_KEY is not set');

let response;
try {
	response = await fetch(args.apiUrl, {
		method: 'POST',
		headers: {
			'X-Auth-Token': token,
			'Content-Type': 'application/json'
		},
		body: JSON.stringify(body),
		signal: AbortSignal.timeout(30_000)
	});
} catch (error) {
	fail(`request failed: ${error.message}`);
}

const text = await response.text();
if (!response.ok) {
	console.error(`invalidate-edge: error: API responded ${response.status}: ${text}`);
	process.exit(1);
}

let purge;
try {
	purge = JSON.parse(text);
} catch {
	fail(`unexpected API response (not JSON): ${text}`);
}

console.log(
	`invalidate-edge: purge request ${purge.id ?? '(no id)'} created for pipeline ` +
		`${args.pipelineId}, status: ${purge.status ?? 'unknown'}.`
);

if (!args.wait) process.exit(0);

// Wait for the purge to complete before the smoke tests run: poll the
// official status endpoint with a bounded deadline. Statuses come from the
// Scaleway Edge Services API (pending, in_progress, done, error).
if (!purge.id) fail('API response has no purge request id: cannot wait for completion');
if (purge.status === 'done') {
	console.log(`invalidate-edge: purge request ${purge.id} is already done.`);
	process.exit(0);
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const statusUrl = `${args.apiUrl.replace(/\/+$/, '')}/${purge.id}`;
const deadline = Date.now() + args.waitTimeoutMs;
let lastStatus = purge.status ?? 'unknown';

while (Date.now() < deadline) {
	await sleep(args.waitIntervalMs);
	let statusResponse;
	try {
		statusResponse = await fetch(statusUrl, {
			headers: { 'X-Auth-Token': token },
			signal: AbortSignal.timeout(30_000)
		});
	} catch (error) {
		console.error(`invalidate-edge: warning: status poll failed (${error.message}), retrying.`);
		continue;
	}
	if (!statusResponse.ok) {
		console.error(
			`invalidate-edge: warning: status poll responded ${statusResponse.status}, retrying.`
		);
		continue;
	}
	let current;
	try {
		current = JSON.parse(await statusResponse.text());
	} catch {
		console.error('invalidate-edge: warning: non-JSON status response, retrying.');
		continue;
	}
	lastStatus = current.status ?? 'unknown';
	if (lastStatus === 'done') {
		console.log(`invalidate-edge: purge request ${purge.id} completed (status: done).`);
		process.exit(0);
	}
	if (lastStatus === 'error') {
		fail(`purge request ${purge.id} failed: API status is "error"`);
	}
	console.log(`invalidate-edge: purge request ${purge.id} status: ${lastStatus}, waiting...`);
}

fail(
	`purge request ${purge.id} did not complete within ${args.waitTimeoutMs} ms ` +
		`(last status: ${lastStatus})`
);
