#!/usr/bin/env node
/**
 * Deny-all logging proxy for Playwright containment proof.
 *
 * Listens on 127.0.0.1:8899. Allows localhost/127.0.0.1 traffic (forwarded),
 * denies and logs ALL other hosts. Writes every denied request to a log file.
 *
 * Usage:
 *   node scripts/deny-all-proxy.mjs &
 *   PROXY_PID=$!
 *   # Control: external request must be denied and logged
 *   curl -s -x http://127.0.0.1:8899 https://example.com/ -o /dev/null -w '%{http_code}'
 *   # Control: localhost request must be allowed
 *   curl -s -x http://127.0.0.1:8899 http://localhost:4174/landing/ -o /dev/null -w '%{http_code}'
 *   # Run tests with PLAYWRIGHT_PROXY=http://127.0.0.1:8899
 *   # Read log: cat /tmp/proxy-denied.log
 *   kill $PROXY_PID
 */
import http from 'node:http';
import net from 'node:net';
import { writeFileSync, appendFileSync, readFileSync } from 'node:fs';

const PROXY_PORT = parseInt(process.env.PROXY_PORT || '8877', 10);
const LOG_FILE = process.env.PROXY_LOG_FILE || '/tmp/proxy-denied.log';

// Clear log on start
writeFileSync(LOG_FILE, '');

function logDenied(entry) {
	const line = `${new Date().toISOString()} DENIED ${entry}\n`;
	appendFileSync(LOG_FILE, line);
	console.log(`[proxy] DENIED: ${entry}`);
}

function isLocalhost(host) {
	if (!host) return false;
	const hostname = host.split(':')[0];
	return hostname === 'localhost' || hostname === '127.0.0.1' || hostname === '::1';
}

// Control endpoint: GET /__proxy_control__ returns the current log
// Control endpoint: POST /__proxy_control__/clear clears the log
const server = http.createServer((req, res) => {
	const host = req.headers.host || '';

	// Control endpoints (only on localhost)
	if (isLocalhost(host) && req.url === '/__proxy_control__') {
		res.writeHead(200, { 'content-type': 'text/plain' });
		res.end(readFileSync(LOG_FILE, 'utf-8'));
		return;
	}
	if (isLocalhost(host) && req.url === '/__proxy_control__/clear' && req.method === 'POST') {
		writeFileSync(LOG_FILE, '');
		res.writeHead(200);
		res.end('cleared');
		return;
	}

	if (isLocalhost(host)) {
		// Allow localhost — forward the request.
		// For proxy requests, req.url is the FULL URL (e.g.
		// "http://localhost:4174/landing/"), so parse out just the path.
		let path = req.url || '/';
		try {
			const parsed = new URL(req.url, `http://${host}`);
			path = parsed.pathname + parsed.search;
		} catch {
			// req.url is already a path — use as-is
		}
		const [hostname, port] = host.split(':');
		const proxyReq = http.request(
			{
				hostname,
				port: port || 80,
				path,
				method: req.method,
				headers: { ...req.headers, host }
			},
			(proxyRes) => {
				res.writeHead(proxyRes.statusCode || 502, proxyRes.headers);
				proxyRes.pipe(res);
			}
		);
		proxyReq.on('error', (err) => {
			console.error(`[proxy] Forward error: ${err.message}`);
			res.writeHead(502);
			res.end('Proxy forward error');
		});
		req.pipe(proxyReq);
	} else {
		logDenied(`HTTP ${req.method} ${req.url} (host: ${host})`);
		res.writeHead(403, { 'content-type': 'text/plain' });
		res.end('Denied by contain-all proxy');
	}
});

// HTTPS CONNECT tunneling
server.on('connect', (req, clientSocket, head) => {
	const target = req.url || ''; // host:port
	if (isLocalhost(target)) {
		const [hostname, port] = target.split(':');
		const serverSocket = net.connect(parseInt(port || '443', 10), hostname, () => {
			clientSocket.write('HTTP/1.1 200 Connection Established\r\n\r\n');
			if (head && head.length > 0) serverSocket.write(head);
			serverSocket.pipe(clientSocket);
			clientSocket.pipe(serverSocket);
		});
		serverSocket.on('error', () => clientSocket.destroy());
		clientSocket.on('error', () => serverSocket.destroy());
	} else {
		logDenied(`CONNECT ${target}`);
		clientSocket.write('HTTP/1.1 403 Forbidden\r\n\r\n');
		clientSocket.destroy();
	}
});

server.listen(PROXY_PORT, '127.0.0.1', () => {
	console.log(`[proxy] Deny-all logging proxy on 127.0.0.1:${PROXY_PORT}`);
	console.log(`[proxy] Log file: ${LOG_FILE}`);
	console.log(`[proxy] Control: GET /__proxy_control__ (read log), POST /__proxy_control__/clear`);
});
