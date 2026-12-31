/**
 * Global setup for the analytics Playwright suites — fail-closed containment
 * verification. Runs AFTER the config-level webServers have started
 * (Playwright starts config webServer plugins before globalSetup) and BEFORE
 * any browser is launched.
 *
 * Verifies that the process listening on the containment port is really our
 * deny-all proxy (identity endpoint: name, version, port, live pid), that it
 * created a fresh per-run log file, and that the log is empty before tests
 * start. Any failure throws — Playwright then aborts the run before any
 * browser traffic, so a missing, occupied or wrong-process port can never
 * silently produce an uncontained run.
 */
import fs from 'node:fs';
import path from 'node:path';
import {
	CONTAINMENT_IDENTITY_NAME,
	CONTAINMENT_IDENTITY_URL,
	CONTAINMENT_IDENTITY_VERSION,
	CONTAINMENT_LOG_FILE_ENV,
	CONTAINMENT_PROXY_PORT
} from './containment-constants.ts';

interface ProxyIdentity {
	name?: unknown;
	version?: unknown;
	port?: unknown;
	pid?: unknown;
	logFile?: unknown;
	startedAt?: unknown;
}

export default async function containmentGlobalSetup(): Promise<void> {
	const problems: string[] = [];
	let identity: ProxyIdentity | null = null;

	try {
		const response = await fetch(CONTAINMENT_IDENTITY_URL, {
			signal: AbortSignal.timeout(5000)
		});
		if (!response.ok) {
			problems.push(
				`identity endpoint ${CONTAINMENT_IDENTITY_URL} returned HTTP ${response.status}`
			);
		} else {
			identity = (await response.json()) as ProxyIdentity;
		}
	} catch (error) {
		problems.push(
			`cannot reach the containment proxy identity endpoint at ${CONTAINMENT_IDENTITY_URL}: ${(error as Error).message}`
		);
	}

	if (identity) {
		if (
			identity.name !== CONTAINMENT_IDENTITY_NAME ||
			identity.version !== CONTAINMENT_IDENTITY_VERSION
		) {
			problems.push(
				`port ${CONTAINMENT_PROXY_PORT} is served by an unexpected process ` +
					`(got name=${String(identity.name)} version=${String(identity.version)}; ` +
					`expected ${CONTAINMENT_IDENTITY_NAME} v${CONTAINMENT_IDENTITY_VERSION})`
			);
		}
		if (identity.port !== CONTAINMENT_PROXY_PORT) {
			problems.push(
				`identity reports port ${String(identity.port)}, expected ${CONTAINMENT_PROXY_PORT}`
			);
		}
		if (typeof identity.pid !== 'number') {
			problems.push('identity response is missing a numeric pid');
		} else {
			try {
				process.kill(identity.pid, 0);
			} catch {
				problems.push(`proxy pid ${identity.pid} is not alive`);
			}
		}

		const logFile = identity.logFile;
		if (
			typeof logFile !== 'string' ||
			!path.isAbsolute(logFile) ||
			!/^denied-.+\.log$/.test(path.basename(logFile))
		) {
			problems.push(`identity returned an invalid logFile: ${String(logFile)}`);
		} else if (!fs.existsSync(logFile)) {
			problems.push(`proxy log file does not exist: ${logFile}`);
		} else {
			const content = fs.readFileSync(logFile, 'utf8');
			if (content.trim().length > 0) {
				problems.push(
					`proxy log is not empty before any test ran (denied request during startup?):\n${content.trim()}`
				);
			} else {
				// Hand the log path to globalTeardown (same runner process).
				process.env[CONTAINMENT_LOG_FILE_ENV] = logFile;
			}
		}
	}

	if (problems.length > 0) {
		throw new Error(
			'CONTAINMENT SETUP FAILURE — refusing to launch browsers without a verified ' +
				`deny-all proxy on port ${CONTAINMENT_PROXY_PORT}:\n- ${problems.join('\n- ')}`
		);
	}
	console.log(
		`[containment] verified ${CONTAINMENT_IDENTITY_NAME} v${CONTAINMENT_IDENTITY_VERSION} ` +
			`on port ${CONTAINMENT_PROXY_PORT}; log: ${process.env[CONTAINMENT_LOG_FILE_ENV]}`
	);
}
