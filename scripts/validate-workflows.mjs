#!/usr/bin/env node
/**
 * Offline validation of the GitHub Actions workflows: no cloud, no network,
 * no secrets. Run by CI (step "Validate workflow files (offline)" of the
 * Verify job) and locally via `pnpm validate:workflows`.
 *
 * Checks, per workflow file in .github/workflows/:
 * 1. every `uses:` step is pinned to a full 40-character commit SHA;
 * 2. the top-level `permissions` block exists and grants no write;
 * 3. `deploy-*` workflows are manually dispatched only (no push/pull_request
 *    trigger), declare a `concurrency` block and validate the main ref;
 * 4. jobs that build or validate (ids matching validate|verify|build|test)
 *    never reference the `secrets` context — credentials stay scoped to the
 *    cloud jobs;
 * 5. every job that references the `secrets` context declares the
 *    `production` GitHub environment, where those secrets are scoped;
 * 6. `TF_VAR_application_id` (the fail-closed infra variable identifying
 *    the IAM application principal) is set from `vars.SCW_APPLICATION_ID`
 *    in the `deploy-infra` job of `deploy-scaleway.yml` only; everywhere
 *    else (mocked CI tests) it must be a dummy UUID literal, never the
 *    secrets or vars context;
 * 7. ci.yml keeps the required check name "Verify (format, types, build,
 *    tests)".
 *
 * Exits non-zero on the first failing check so CI fails safely.
 */
import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { parse } from 'yaml';

const WORKFLOWS_DIR = fileURLToPath(new URL('../.github/workflows/', import.meta.url));
const PINNED_USES = /^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+@[0-9a-f]{40}$/;
const OFFLINE_JOB_ID = /^(validate|verify|build|test)/i;
const REQUIRED_CHECK_NAME = 'Verify (format, types, build, tests)';
const UUID_LITERAL =
	/^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$/;

const failures = [];
function check(ok, message) {
	if (ok) console.log(`  ok: ${message}`);
	else {
		console.error(`  FAIL: ${message}`);
		failures.push(message);
	}
}

const files = readdirSync(WORKFLOWS_DIR)
	.filter((name) => name.endsWith('.yml'))
	.sort();
if (files.length === 0) {
	console.error(`validate-workflows: error: no workflow files in ${WORKFLOWS_DIR}`);
	process.exit(1);
}

for (const file of files) {
	console.log(`${file}:`);
	let doc;
	try {
		doc = parse(readFileSync(join(WORKFLOWS_DIR, file), 'utf-8'));
	} catch (error) {
		check(false, `invalid YAML: ${error.message}`);
		continue;
	}
	if (!doc || typeof doc !== 'object' || !doc.jobs) {
		check(false, 'missing jobs map');
		continue;
	}

	// 1. Pinned action SHAs.
	for (const [jobId, job] of Object.entries(doc.jobs)) {
		for (const step of job.steps ?? []) {
			if (step.uses !== undefined) {
				check(PINNED_USES.test(step.uses), `job "${jobId}" pins ${step.uses} to a full commit SHA`);
			}
		}
	}

	// 2. Read-only top-level permissions.
	const permissions = doc.permissions;
	check(
		permissions && typeof permissions === 'object' && !Array.isArray(permissions),
		'top-level permissions block exists'
	);
	if (permissions && typeof permissions === 'object' && !Array.isArray(permissions)) {
		for (const [scope, level] of Object.entries(permissions)) {
			check(
				level === 'read' || level === 'none',
				`top-level permissions.${scope} is read-only (found "${level}")`
			);
		}
	}

	// 3. Deployment workflows: manual dispatch only, concurrency, main ref.
	if (file.startsWith('deploy-')) {
		// The `yaml` parser uses the YAML 1.2 core schema where `on` stays a
		// string; the boolean fallback covers 1.1 parsers.
		const on = doc.on ?? doc[true];
		const triggers = on && typeof on === 'object' ? Object.keys(on) : [on];
		check(
			triggers.length === 1 && triggers[0] === 'workflow_dispatch',
			`trigger is workflow_dispatch only (found: ${triggers.join(', ')})`
		);
		check(
			doc.concurrency && typeof doc.concurrency === 'object' && doc.concurrency.group,
			'declares a concurrency group'
		);
		check(
			JSON.stringify(doc).includes('refs/heads/main'),
			'validates the main branch ref before deploying'
		);
	}

	// 4. No secrets in build/validation jobs.
	for (const [jobId, job] of Object.entries(doc.jobs)) {
		if (OFFLINE_JOB_ID.test(jobId)) {
			check(
				!JSON.stringify(job).includes('secrets.'),
				`job "${jobId}" does not reference the secrets context`
			);
		}
	}

	// 5. Secrets only inside the production environment, where they are scoped.
	for (const [jobId, job] of Object.entries(doc.jobs)) {
		if (!JSON.stringify(job).includes('secrets.')) continue;
		const environment = job.environment;
		const name =
			typeof environment === 'string'
				? environment
				: environment && typeof environment === 'object'
					? environment.name
					: undefined;
		check(
			name === 'production',
			`job "${jobId}" references secrets and declares environment: production (found: ${name ?? 'none'})`
		);
	}

	// 6. TF_VAR_application_id: repo variable in deploy-infra only, dummy
	// UUID literal elsewhere. Inspect the actual env values (job-level and
	// step-level), not substrings of the whole job: other variables may
	// legitimately reference secrets.
	for (const [jobId, job] of Object.entries(doc.jobs)) {
		const envs = [
			job.env && typeof job.env === 'object' ? job.env : {},
			...(job.steps ?? []).map((step) => (step.env && typeof step.env === 'object' ? step.env : {}))
		];
		const values = envs
			.map((env) => env.TF_VAR_application_id)
			.filter((value) => value !== undefined)
			.map(String);
		if (values.length === 0) continue;
		if (file === 'deploy-scaleway.yml' && jobId === 'deploy-infra') {
			check(
				values.some((value) => value.includes('vars.SCW_APPLICATION_ID')),
				`job "${jobId}" sets TF_VAR_application_id from vars.SCW_APPLICATION_ID (fail-closed infra variable)`
			);
			check(
				values.every((value) => !value.includes('secrets.')),
				`job "${jobId}" never maps TF_VAR_application_id from the secrets context (it is a public identifier, not a secret)`
			);
		} else {
			check(
				values.every((value) => UUID_LITERAL.test(value)),
				`job "${jobId}" sets TF_VAR_application_id as a dummy UUID literal, never the secrets or vars context (found in ${file})`
			);
		}
	}

	// 7. Required check name of the CI workflow.
	if (file === 'ci.yml') {
		const names = Object.values(doc.jobs).map((job) => job.name);
		check(
			names.includes(REQUIRED_CHECK_NAME),
			`keeps the required check name "${REQUIRED_CHECK_NAME}"`
		);
	}
}

if (failures.length > 0) {
	console.error(`\nvalidate-workflows: ${failures.length} check(s) failed.`);
	process.exit(1);
}
console.log('\nvalidate-workflows: all checks passed.');
