#!/usr/bin/env node
/**
 * Upload the static build to S3-compatible object storage (Scaleway Object
 * Storage) in a cache-safe order, without any destructive delete.
 *
 * Order and caching policy:
 * 1. immutable assets (`_app/immutable/`, content-hashed by Vite) and the
 *    other static files first, so the HTML never references an object that
 *    is not uploaded yet;
 * 2. HTML files last, with `Cache-Control: no-cache` so a new deployment is
 *    picked up immediately once the Edge Services cache is invalidated.
 *
 * Objects that disappeared from the build are left untouched: this script
 * never deletes anything (no `aws s3 sync --delete`).
 *
 * Usage:
 *   node scripts/upload-site.mjs --dir build --bucket my-bucket [--prefix ""]
 *     [--endpoint-url https://s3.fr-par.scw.cloud] [--region fr-par] [--dry-run]
 *
 * Credentials come from the standard AWS environment variables
 * (AWS_ACCESS_KEY_ID / AWS_SECRET_ACCESS_KEY), read by the AWS CLI.
 * --dry-run prints the exact commands without executing them: the offline
 * simulation run by CI and local verification.
 */
import { spawnSync } from 'node:child_process';
import { readdirSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';

const DEFAULT_ENDPOINT_URL = 'https://s3.fr-par.scw.cloud';
const DEFAULT_REGION = 'fr-par';

const CACHE_IMMUTABLE = 'public, max-age=31536000, immutable';
const CACHE_STATIC = 'public, max-age=3600';
const CACHE_HTML = 'no-cache';

const MIME_TYPES = new Map([
	['.html', 'text/html; charset=utf-8'],
	['.css', 'text/css; charset=utf-8'],
	['.js', 'text/javascript; charset=utf-8'],
	['.mjs', 'text/javascript; charset=utf-8'],
	['.json', 'application/json; charset=utf-8'],
	['.map', 'application/json; charset=utf-8'],
	['.webmanifest', 'application/manifest+json; charset=utf-8'],
	['.svg', 'image/svg+xml'],
	['.png', 'image/png'],
	['.jpg', 'image/jpeg'],
	['.jpeg', 'image/jpeg'],
	['.gif', 'image/gif'],
	['.webp', 'image/webp'],
	['.ico', 'image/x-icon'],
	['.woff', 'font/woff'],
	['.woff2', 'font/woff2'],
	['.ttf', 'font/ttf'],
	['.txt', 'text/plain; charset=utf-8'],
	['.xml', 'application/xml; charset=utf-8'],
	['.pdf', 'application/pdf']
]);

const USAGE =
	'Usage: node scripts/upload-site.mjs --dir <build-dir> --bucket <name> [--prefix ""] [--endpoint-url <url>] [--region <region>] [--dry-run]';

function fail(message) {
	console.error(`upload-site: error: ${message}`);
	console.error(USAGE);
	process.exit(1);
}

function parseArgs(argv) {
	const args = {
		prefix: '',
		endpointUrl: DEFAULT_ENDPOINT_URL,
		region: DEFAULT_REGION,
		dryRun: false
	};
	for (let i = 0; i < argv.length; i++) {
		const arg = argv[i];
		if (arg === '--dry-run') {
			args.dryRun = true;
		} else if (arg.startsWith('--')) {
			const key = arg.slice(2);
			const value = argv[++i];
			if (value === undefined) fail(`missing value for ${arg}`);
			if (key === 'dir') args.dir = value;
			else if (key === 'bucket') args.bucket = value;
			else if (key === 'prefix') args.prefix = value;
			else if (key === 'endpoint-url') args.endpointUrl = value;
			else if (key === 'region') args.region = value;
			else fail(`unknown option ${arg}`);
		} else {
			fail(`unexpected argument ${arg}`);
		}
	}
	return args;
}

/** Recursively list the files of a directory, as sorted POSIX relative paths. */
function walk(dir, base = dir) {
	const files = [];
	let names;
	try {
		names = readdirSync(dir).sort();
	} catch (cause) {
		throw new Error(`cannot read directory ${dir}: ${cause.message}`, { cause });
	}
	for (const name of names) {
		const full = join(dir, name);
		let stat;
		try {
			stat = statSync(full);
		} catch (cause) {
			throw new Error(`cannot stat ${full}: ${cause.message}`, { cause });
		}
		if (stat.isDirectory()) files.push(...walk(full, base));
		else if (stat.isFile()) files.push(relative(base, full).split(sep).join('/'));
	}
	return files;
}

function classify(rel) {
	if (rel.endsWith('.html')) return 'html';
	if (rel.startsWith('_app/immutable/')) return 'immutable';
	return 'static';
}

function cacheControl(kind) {
	if (kind === 'immutable') return CACHE_IMMUTABLE;
	if (kind === 'html') return CACHE_HTML;
	return CACHE_STATIC;
}

function contentType(rel) {
	const dot = rel.lastIndexOf('.');
	const ext = dot === -1 ? '' : rel.slice(dot).toLowerCase();
	return MIME_TYPES.get(ext) ?? 'application/octet-stream';
}

function quote(value) {
	return `'${String(value).replaceAll("'", `'\\''`)}'`;
}

const args = parseArgs(process.argv.slice(2));

if (!args.dir) fail('missing required --dir');
if (!args.bucket) fail('missing required --bucket');
if (!/^[a-z0-9][a-z0-9.-]{1,61}[a-z0-9]$/.test(args.bucket)) {
	fail(`invalid bucket name "${args.bucket}"`);
}

let stat;
try {
	stat = statSync(args.dir);
} catch {
	fail(`directory not found: ${args.dir}`);
}
if (!stat.isDirectory()) fail(`not a directory: ${args.dir}`);

let files;
try {
	files = walk(args.dir);
} catch (error) {
	fail(error.message);
}
if (files.length === 0) fail(`no files found in ${args.dir}`);
if (!files.includes('index.html')) fail(`no index.html found in ${args.dir}: not a site build?`);

// Normalize the key prefix: no leading slash, exactly one trailing slash.
let prefix = args.prefix.replace(/^\/+/, '');
if (prefix !== '' && !prefix.endsWith('/')) prefix += '/';

// Cache-safe order: immutable assets and static files first, HTML last.
const ordered = [
	...files.filter((f) => classify(f) === 'immutable'),
	...files.filter((f) => classify(f) === 'static'),
	...files.filter((f) => classify(f) === 'html')
];

const counts = { immutable: 0, static: 0, html: 0 };
for (const file of ordered) counts[classify(file)]++;

console.log(
	`upload-site: ${ordered.length} files from ${args.dir} -> s3://${args.bucket}/${prefix}` +
		` (${counts.immutable} immutable, ${counts.static} static, ${counts.html} html)` +
		(args.dryRun ? ' [dry-run]' : '')
);

const commands = ordered.map((file) => {
	const kind = classify(file);
	return [
		'aws',
		's3',
		'cp',
		quote(join(args.dir, ...file.split('/'))),
		quote(`s3://${args.bucket}/${prefix}${file}`),
		'--content-type',
		quote(contentType(file)),
		'--cache-control',
		quote(cacheControl(kind)),
		'--endpoint-url',
		quote(args.endpointUrl),
		'--region',
		quote(args.region),
		'--only-show-errors'
	].join(' ');
});

if (args.dryRun) {
	for (const command of commands) console.log(command);
	console.log('upload-site: dry-run complete, nothing was uploaded.');
	process.exit(0);
}

const aws = spawnSync('aws', ['--version'], { encoding: 'utf-8' });
if (aws.error || aws.status !== 0) {
	fail('the AWS CLI (v2) is required but was not found in PATH');
}

let uploaded = 0;
for (const file of ordered) {
	const kind = classify(file);
	const result = spawnSync(
		'aws',
		[
			's3',
			'cp',
			join(args.dir, ...file.split('/')),
			`s3://${args.bucket}/${prefix}${file}`,
			'--content-type',
			contentType(file),
			'--cache-control',
			cacheControl(kind),
			'--endpoint-url',
			args.endpointUrl,
			'--region',
			args.region,
			'--only-show-errors'
		],
		{ stdio: 'inherit' }
	);
	if (result.error || result.status !== 0) {
		console.error(`upload-site: error: upload failed for ${file}, aborting.`);
		process.exit(1);
	}
	uploaded++;
}

console.log(`upload-site: uploaded ${uploaded}/${ordered.length} files, no delete performed.`);
