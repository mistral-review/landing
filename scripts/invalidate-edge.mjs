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
 * Usage:
 *   node scripts/invalidate-edge.mjs --pipeline-id <uuid> (--all | --assets a,b)
 *     [--api-url <url>] [--dry-run]
 *
 * The Scaleway secret key is read from the SCW_SECRET_KEY environment
 * variable. --dry-run prints the request without sending it: the offline
 * simulation run by CI and local verification. Any API error exits non-zero
 * so the deployment workflow fails safely.
 */
const DEFAULT_API_URL = 'https://api.scaleway.com/edge-services/v1beta1/purge-requests';
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const USAGE =
	'Usage: node scripts/invalidate-edge.mjs --pipeline-id <uuid> (--all | --assets <path,path>) [--api-url <url>] [--dry-run]';

function fail(message) {
	console.error(`invalidate-edge: error: ${message}`);
	console.error(USAGE);
	process.exit(1);
}

function parseArgs(argv) {
	const args = { apiUrl: DEFAULT_API_URL, dryRun: false, all: false, assets: null };
	for (let i = 0; i < argv.length; i++) {
		const arg = argv[i];
		if (arg === '--dry-run') args.dryRun = true;
		else if (arg === '--all') args.all = true;
		else if (arg.startsWith('--')) {
			const key = arg.slice(2);
			const value = argv[++i];
			if (value === undefined) fail(`missing value for ${arg}`);
			if (key === 'pipeline-id') args.pipelineId = value;
			else if (key === 'assets') args.assets = value;
			else if (key === 'api-url') args.apiUrl = value;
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
