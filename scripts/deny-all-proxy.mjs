#!/usr/bin/env node
/**
 * Deny-all logging proxy — fail-closed network containment for the
 * analytics Playwright suites (playwright.analytics.config.ts and
 * playwright.analytics-guard.config.ts).
 *
 * Port: 127.0.0.1:8877 everywhere (configs, docs, this header). The
 * Playwright configs start this script themselves as a webServer entry
 * (reuseExistingServer: false) and always set use.proxy — there is NO
 * optional environment switch, so a missing or misspelled variable cannot
 * silently disable containment.
 *
 * Fail-closed startup semantics:
 * - The port is acquired FIRST. Only after the server is listening is a
 *   fresh, per-run log file created (proxy-logs/denied-<timestamp>-<pid>.log,
 *   resolved against the current working directory, which Playwright sets
 *   to the config directory = repository root).
 * - If the port is already occupied (EADDRINUSE) or any startup error
 *   occurs, the process exits non-zero with an actionable message and
 *   NEVER creates, truncates or alters any log file — a second start on
 *   the same port cannot destroy the first run's evidence.
 * - There is no /clear endpoint and no log-wiping HTTP API: evidence can
 *   only be read from disk. globalSetup verifies this proxy's identity
 *   (GET /__proxy_identity__) before any browser launches; globalTeardown
 *   fails the run if the log is missing, unreadable, or contains ANY
 *   denied request.
 *
 * Deny policy (logged with BOTH the request-URL host and the Host header
 * so a forged Host header cannot hide an external attempt):
 * - Only exact loopback hosts are allowed: localhost, 127.0.0.1, ::1.
 *   Lookalikes (localhost.evil.com, 127.0.0.1.nip.io, trailing dots,
 *   decimal/octal IP encodings, userinfo tricks) are denied.
 * - Plain HTTP proxy requests (absolute-URI form) are forwarded only when
 *   both the URL host and the Host header are loopback.
 * - CONNECT tunnels are allowed only to loopback targets.
 * - Everything else is denied with HTTP 403 and appended to the log.
 *
 * Manual usage (controls):
 *   node scripts/deny-all-proxy.mjs &          # listens on 127.0.0.1:8877
 *   curl -x http://127.0.0.1:8877 http://example.com/     # 403 + log entry
 *   curl -x http://127.0.0.1:8877 https://example.com/    # CONNECT 403 + log
 *   curl -x http://127.0.0.1:8877 http://localhost:4174/  # forwarded (200)
 *   cat proxy-logs/denied-*.log                 # read evidence from disk
 */
import http from 'node:http';
import net from 'node:net';
import path from 'node:path';
import { appendFileSync, mkdirSync, writeFileSync } from 'node:fs';

// Identity constants are mirrored in scripts/containment-constants.ts
// (imported by the Playwright configs and the global setup/teardown hooks).
// globalSetup fails closed if the two ever drift apart.
const IDENTITY_NAME = 'mistral-review-deny-all-proxy';
const IDENTITY_VERSION = 2;

const PROXY_PORT = Number.parseInt(process.env.PROXY_PORT || '8877', 10);
const PROXY_HOST = '127.0.0.1';
const LOG_DIR = path.resolve(process.env.PROXY_LOG_DIR || 'proxy-logs');

// Strict loopback allowlist — exact matches only, no suffix/prefix tricks.
const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '::1', '[::1]']);

let logFile = null;
let accessFile = null;
let startedAt = null;

function isLocalHost(host) {
	if (typeof host !== 'string') return false;
	// Strip an optional port (host:port, [::1]:port) and lowercase.
	let hostname = host.trim().toLowerCase();
	if (hostname.startsWith('[')) {
		const end = hostname.indexOf(']');
		if (end === -1) return false;
		hostname = hostname.slice(0, end + 1);
	} else {
		const colon = hostname.lastIndexOf(':');
		if (colon !== -1 && hostname.indexOf(':') === colon) hostname = hostname.slice(0, colon);
	}
	return LOCAL_HOSTS.has(hostname);
}

function logDenied(entry) {
	if (!logFile) return; // Before listen: nothing can be served anyway.
	const line = `${new Date().toISOString()} DENIED ${entry}\n`;
	appendFileSync(logFile, line);
	console.error(`[deny-all-proxy] ${line.trim()}`);
}

// Forwarded loopback requests go to a SEPARATE access log — positive
// evidence that forwarding happened, kept out of the denied log that
// globalTeardown audits.
function logForward(entry) {
	if (!accessFile) return;
	appendFileSync(accessFile, `${new Date().toISOString()} FORWARD ${entry}\n`);
}

function denyHttp(res, entry) {
	logDenied(entry);
	res.writeHead(403, { 'content-type': 'text/plain' });
	res.end('Denied by deny-all-proxy: only exact loopback hosts are allowed.\n');
}

function serveIdentity(res) {
	if (!logFile) {
		res.writeHead(503, { 'content-type': 'text/plain' });
		res.end('deny-all-proxy not ready\n');
		return;
	}
	res.writeHead(200, { 'content-type': 'application/json' });
	res.end(
		JSON.stringify({
			name: IDENTITY_NAME,
			version: IDENTITY_VERSION,
			port: PROXY_PORT,
			pid: process.pid,
			logFile,
			accessFile,
			startedAt
		})
	);
}

// Forward a plain-HTTP request to a loopback target. `localhost` may resolve
// to ::1 or 127.0.0.1 depending on the host — try each in turn so forwarding
// works regardless of which family the local server bound to.
function forwardHttp(req, res, target, attempt = 0) {
	const candidates = [
		target.hostname,
		target.hostname === 'localhost' ? '127.0.0.1' : null,
		target.hostname === 'localhost' ? '::1' : null
	].filter((value, index, array) => value && array.indexOf(value) === index);
	const hostname = candidates[Math.min(attempt, candidates.length - 1)];
	if (attempt === 0)
		logForward(`HTTP ${req.method} ${target.href} (via ${hostname}:${target.port || 80})`);
	const upstream = http.request(
		{
			hostname,
			port: target.port || 80,
			path: target.pathname + target.search,
			method: req.method,
			headers: { ...req.headers, host: target.host }
		},
		(upstreamRes) => {
			res.writeHead(upstreamRes.statusCode || 502, upstreamRes.headers);
			upstreamRes.pipe(res);
		}
	);
	upstream.on('error', (error) => {
		if (attempt < candidates.length - 1) {
			forwardHttp(req, res, target, attempt + 1);
			return;
		}
		console.error(`[deny-all-proxy] local forward failed: ${error.message}`);
		if (!res.headersSent) res.writeHead(502, { 'content-type': 'text/plain' });
		res.end(`deny-all-proxy: loopback forward failed: ${error.message}\n`);
	});
	req.pipe(upstream);
}

const server = http.createServer((req, res) => {
	const rawUrl = req.url || '/';
	const hostHeader = req.headers.host || '';

	// Origin-form request addressed to the proxy itself (Playwright's
	// readiness check and manual identity/control queries).
	if (rawUrl.startsWith('/')) {
		if (!isLocalHost(hostHeader)) {
			denyHttp(
				res,
				`HTTP ${req.method} ${rawUrl} (url-host=<origin-form> host-header=${hostHeader})`
			);
			return;
		}
		if (rawUrl === '/__proxy_identity__') {
			serveIdentity(res);
			return;
		}
		res.writeHead(404, { 'content-type': 'text/plain' });
		res.end('deny-all-proxy: not found\n');
		return;
	}

	// Absolute-form proxied request: the URL host AND the Host header must
	// both be loopback, otherwise the request is denied and logged with both
	// values (a forged Host header cannot hide an external URL host).
	let target;
	try {
		target = new URL(rawUrl);
	} catch {
		denyHttp(res, `HTTP ${req.method} <unparseable-url> (host-header=${hostHeader})`);
		return;
	}
	const urlHost = target.hostname;
	if (!isLocalHost(urlHost) || !isLocalHost(hostHeader)) {
		denyHttp(res, `HTTP ${req.method} ${rawUrl} (url-host=${urlHost} host-header=${hostHeader})`);
		return;
	}
	if (target.protocol !== 'http:') {
		denyHttp(
			res,
			`HTTP ${req.method} ${rawUrl} (url-host=${urlHost} host-header=${hostHeader} reason=non-http-scheme)`
		);
		return;
	}
	// Never forward to ourselves (infinite loop guard).
	if (isLocalHost(urlHost) && (target.port || '80') === String(PROXY_PORT)) {
		if (target.pathname === '/__proxy_identity__') {
			serveIdentity(res);
			return;
		}
		res.writeHead(404, { 'content-type': 'text/plain' });
		res.end('deny-all-proxy: not found\n');
		return;
	}
	forwardHttp(req, res, target);
});

// HTTPS CONNECT tunneling: only exact loopback targets are tunneled.
server.on('connect', (req, clientSocket, head) => {
	const target = req.url || ''; // host:port
	const hostHeader = req.headers.host || '';
	let hostname = target;
	let port = '443';
	if (target.startsWith('[')) {
		const end = target.indexOf(']');
		if (end !== -1) {
			hostname = target.slice(0, end + 1);
			port = target.slice(end + 2) || '443';
		}
	} else {
		const colon = target.lastIndexOf(':');
		if (colon !== -1) {
			hostname = target.slice(0, colon);
			port = target.slice(colon + 1) || '443';
		}
	}
	if (!isLocalHost(hostname) || (hostHeader && !isLocalHost(hostHeader))) {
		logDenied(`CONNECT ${target} (url-host=${hostname} host-header=${hostHeader})`);
		clientSocket.write('HTTP/1.1 403 Forbidden\r\n\r\n');
		clientSocket.destroy();
		return;
	}
	const upstream = net.connect(Number(port), hostname.replace(/^\[|\]$/g, ''), () => {
		logForward(`CONNECT ${target}`);
		clientSocket.write('HTTP/1.1 200 Connection Established\r\n\r\n');
		if (head && head.length > 0) upstream.write(head);
		upstream.pipe(clientSocket);
		clientSocket.pipe(upstream);
	});
	upstream.on('error', () => clientSocket.destroy());
	clientSocket.on('error', () => upstream.destroy());
});

// Fail-closed startup: acquire the port FIRST. Any error exits non-zero
// before a log file is created, so a second start on an occupied port can
// never truncate or alter the first run's log.
server.on('error', (error) => {
	if (error.code === 'EADDRINUSE') {
		console.error(
			`[deny-all-proxy] FATAL: ${PROXY_HOST}:${PROXY_PORT} is already in use (EADDRINUSE). ` +
				'Stop the other process first — this proxy refuses to start rather than ' +
				'share a port or touch an existing log. No log file was created or modified.'
		);
	} else {
		console.error(`[deny-all-proxy] FATAL: listen error: ${error.message}`);
	}
	process.exit(1);
});

server.listen(PROXY_PORT, PROXY_HOST, () => {
	// Port acquired and listening: only NOW create this run's fresh log files.
	try {
		mkdirSync(LOG_DIR, { recursive: true });
		const stamp = new Date().toISOString().replace(/[:.]/g, '-');
		logFile = path.join(LOG_DIR, `denied-${stamp}-${process.pid}.log`);
		accessFile = path.join(LOG_DIR, `access-${stamp}-${process.pid}.log`);
		writeFileSync(logFile, '', { flag: 'wx' });
		writeFileSync(accessFile, '', { flag: 'wx' });
		startedAt = new Date().toISOString();
	} catch (error) {
		console.error(`[deny-all-proxy] FATAL: cannot create log file in ${LOG_DIR}: ${error.message}`);
		process.exit(1);
	}
	console.log(`[deny-all-proxy] listening on http://${PROXY_HOST}:${PROXY_PORT}`);
	console.log(`[deny-all-proxy] identity: http://${PROXY_HOST}:${PROXY_PORT}/__proxy_identity__`);
	console.log(`[deny-all-proxy] denied log: ${logFile}`);
	console.log(`[deny-all-proxy] access log: ${accessFile}`);
});
