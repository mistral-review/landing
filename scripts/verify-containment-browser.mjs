#!/usr/bin/env node
/**
 * Real-browser containment verification for scripts/deny-all-proxy.mjs.
 *
 * Standalone proof (not part of the Playwright suites) that:
 * 1. A real browser can load a LOOPBACK page THROUGH the proxy (forwarding
 *    works — Chromium is forced to proxy loopback with the <-loopback>
 *    bypass token; the proxy access log records the forwarded request).
 * 2. A real browser request to an external HTTP host is denied by the proxy
 *    (403 + "Denied by deny-all-proxy" body) and logged.
 * 3. A real browser request to an external HTTPS host fails at CONNECT and
 *    is logged.
 * 4. The denied log contains the external attempts and NO loopback entry.
 *
 * The script starts its OWN proxy instance on port 8878 (PROXY_PORT override)
 * with its own temporary log directory, so it never interferes with a suite
 * run or a manually started proxy on 8877.
 *
 * Usage: node scripts/verify-containment-browser.mjs
 * Exit code 0 = all proofs passed, 1 = any proof failed.
 */
import http from 'node:http';
import path from 'node:path';
import os from 'node:os';
import fs from 'node:fs';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { chromium, webkit } from '@playwright/test';

const here = path.dirname(fileURLToPath(import.meta.url));
const PROXY_PORT = 8878;
const PROXY_SERVER = `http://127.0.0.1:${PROXY_PORT}`;
const IDENTITY_URL = `${PROXY_SERVER}/__proxy_identity__`;
const LOG_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'containment-browser-'));

const results = [];
function check(name, ok, detail = '') {
	results.push({ name, ok, detail });
	console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? ` — ${detail}` : ''}`);
}

async function waitForIdentity(timeoutMs = 15000) {
	const deadline = Date.now() + timeoutMs;
	while (Date.now() < deadline) {
		try {
			const res = await fetch(IDENTITY_URL, { signal: AbortSignal.timeout(2000) });
			if (res.ok) return await res.json();
		} catch {
			// not up yet
		}
		await new Promise((resolve) => setTimeout(resolve, 200));
	}
	throw new Error(`proxy identity endpoint did not come up at ${IDENTITY_URL}`);
}

async function main() {
	// 1. Start our own proxy instance on 8878 with its own log dir.
	const proxy = spawn(process.execPath, [path.join(here, 'deny-all-proxy.mjs')], {
		env: { ...process.env, PROXY_PORT: String(PROXY_PORT), PROXY_LOG_DIR: LOG_DIR },
		stdio: ['ignore', 'pipe', 'pipe']
	});
	proxy.stderr.on('data', (data) => process.stderr.write(`[proxy] ${data}`));
	let identity;
	try {
		identity = await waitForIdentity();
	} catch (error) {
		proxy.kill();
		throw error;
	}
	check('proxy started with identity', identity.name === 'mistral-review-deny-all-proxy');

	// 2. Local loopback server with distinctive content.
	const localServer = http.createServer((req, res) => {
		res.writeHead(200, { 'content-type': 'text/plain' });
		res.end('local-ok');
	});
	await new Promise((resolve) => localServer.listen(0, '127.0.0.1', resolve));
	const localPort = localServer.address().port;

	try {
		for (const [name, browserType] of [
			['chromium', chromium],
			['webkit', webkit]
		]) {
			// <-loopback subtracts Chromium's implicit loopback bypass so the
			// browser sends even localhost requests through the proxy.
			const browser = await browserType.launch({
				proxy: { server: PROXY_SERVER, bypass: '<-loopback>' }
			});
			try {
				const page = await browser.newPage();

				// Proof 1: loopback page loads THROUGH the proxy.
				let forwardOk = false;
				let forwardDetail = '';
				try {
					const response = await page.goto(`http://localhost:${localPort}/`, {
						timeout: 15000
					});
					const body = await page.textContent('body');
					forwardOk = response?.status() === 200 && body?.includes('local-ok');
					forwardDetail = `status=${response?.status()} body=${JSON.stringify(body?.trim())}`;
				} catch (error) {
					forwardDetail = (error && error.message ? error.message : String(error)).split('\n')[0];
				}
				check(`${name}: loopback page loads through proxy`, forwardOk, forwardDetail);

				// Proof 2: external HTTP is denied by the proxy (403 + body).
				let denyHttpOk = false;
				let denyHttpDetail = '';
				try {
					const response = await page.goto('http://example.com/', { timeout: 15000 });
					const body = await page.textContent('body');
					denyHttpOk = response?.status() === 403 && body?.includes('Denied by deny-all-proxy');
					denyHttpDetail = `status=${response?.status()}`;
				} catch (error) {
					denyHttpDetail = (error && error.message ? error.message : String(error)).split('\n')[0];
				}
				check(`${name}: external HTTP denied (403)`, denyHttpOk, denyHttpDetail);

				// Proof 3: external HTTPS fails at CONNECT.
				let denyHttpsOk = false;
				let denyHttpsDetail = '';
				try {
					await page.goto('https://example.com/', { timeout: 15000 });
					denyHttpsDetail = 'navigation unexpectedly succeeded';
				} catch (error) {
					denyHttpsOk = true;
					denyHttpsDetail = (error && error.message ? error.message : String(error)).split('\n')[0];
				}
				check(`${name}: external HTTPS CONNECT denied`, denyHttpsOk, denyHttpsDetail);
			} finally {
				await browser.close();
			}
		}

		// Proof 4: log evidence — external attempts denied+logged, loopback
		// forwarded (access log) and NOT in the denied log.
		const deniedLog = fs.readFileSync(identity.logFile, 'utf8');
		const accessLog = fs.readFileSync(identity.accessFile, 'utf8');
		check(
			'denied log records external HTTP attempt',
			/denied .*example\.com/i.test(deniedLog),
			`${deniedLog.trim().split('\n').length} entries`
		);
		check(
			'denied log records external CONNECT attempt',
			/denied connect example\.com:443/i.test(deniedLog)
		);
		check(
			'denied log has NO loopback entry',
			!/denied .*localhost|denied .*127\.0\.0\.1/i.test(deniedLog)
		);
		check(
			'access log records loopback forwarding',
			/forward .*localhost/i.test(accessLog),
			`${accessLog.trim().split('\n').filter(Boolean).length} entries`
		);
		console.log(`\n denied log: ${identity.logFile}`);
		console.log(` access log: ${identity.accessFile}`);
	} finally {
		localServer.close();
		proxy.kill();
	}

	const failed = results.filter((r) => !r.ok);
	console.log(`\n${results.length - failed.length}/${results.length} proofs passed`);
	if (failed.length > 0) {
		console.error(`FAILED: ${failed.map((r) => r.name).join('; ')}`);
		process.exit(1);
	}
}

main().catch((error) => {
	console.error(error);
	process.exit(1);
});
