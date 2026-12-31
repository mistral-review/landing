/**
 * Global teardown for the analytics Playwright suites — fail-closed
 * containment audit. Playwright always runs global teardown tasks after the
 * test run (even when tests fail) and reports teardown errors in addition to
 * test failures, so this cannot be skipped and cannot mask the original
 * failure.
 *
 * Fails the run when:
 * - no containment log was recorded (globalSetup never verified the proxy —
 *   the run was not contained), or
 * - the log file is missing or unreadable (evidence destroyed), or
 * - the log contains ANY denied request (an external connection attempt
 *   happened during the run, including in otherwise passing suites).
 *
 * Writes a best-effort `<log>.teardown` marker next to the log as evidence
 * that this audit ran and what it found. The log itself is never modified.
 */
import fs from 'node:fs';
import { CONTAINMENT_LOG_FILE_ENV } from './containment-constants.ts';

export default async function containmentGlobalTeardown(): Promise<void> {
	const problems: string[] = [];
	const logFile = process.env[CONTAINMENT_LOG_FILE_ENV];

	if (!logFile) {
		problems.push(
			'no containment log was recorded — global setup never verified the deny-all ' +
				'proxy, so this run was NOT contained'
		);
	} else {
		let content: string | null = null;
		try {
			content = fs.readFileSync(logFile, 'utf8');
		} catch (error) {
			problems.push(
				`containment log is missing or unreadable: ${logFile} (${(error as Error).message})`
			);
		}
		if (content !== null && content.trim().length > 0) {
			problems.push(
				'the deny-all proxy DENIED external request(s) during this run — ' +
					`the run is not clean:\n${content.trim()}`
			);
		}
		// Best-effort evidence marker: proves this audit ran and its verdict.
		try {
			fs.writeFileSync(
				`${logFile}.teardown`,
				`${new Date().toISOString()} teardown ran; log-bytes=${
					content === null ? 'unreadable' : content.trim().length
				}; problems=${problems.length}\n`
			);
		} catch {
			// Marker is best-effort only; never mask the real verdict.
		}
	}

	if (problems.length > 0) {
		throw new Error(`CONTAINMENT TEARDOWN FAILURE:\n- ${problems.join('\n- ')}`);
	}
	console.log('[containment] teardown ok: proxy log present and empty — run contained');
}
