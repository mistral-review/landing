// Microsoft Clarity runtime loader — same-origin, hostname-gated.
//
// This script is the ONLY path that inserts the Clarity vendor tag. The
// vendor tag URL never appears in the static HTML: it is built here at
// runtime, after checking location.hostname against the allowed-host list.
// On a disallowed host (localhost, preview, any non-production origin) the
// loader exits silently — zero vendor requests, zero vendor script, zero
// console errors. This prevents `pnpm preview` of an enabled build from
// loading the production Clarity tag on localhost.
//
// The loader reads its configuration from data- attributes on its own
// script tag (set by src/routes/+layout.svelte from build-time values):
//   data-project-id    — the public Clarity project ID
//   data-allowed-hosts — comma-separated hostnames allowed to load Clarity
//
// Confirmed model (issue #13): cookieless denied mode. On allowed production
// hosts, Clarity loads every visit with analytics and advertising cookies
// denied by default (set by static/clarity-consent.js before this loader
// runs). No visitor banner or explicit opt-in is implied.
//
// Loaded AFTER static/clarity-consent.js (which sets up the window.clarity
// queue stub and the ConsentV2 default-denied call). Both are classic
// (non-async) scripts, so they execute in document order during parsing.
(function () {
	'use strict';

	// Prevent double-loading if the script is somehow included twice.
	if (window.__clarityLoaderLoaded) return;

	var script = document.currentScript;
	if (!script) return;

	var projectId = script.getAttribute('data-project-id');
	var allowedHostsRaw = script.getAttribute('data-allowed-hosts') || '';
	var allowedHosts = allowedHostsRaw.split(',').map(function (h) {
		return h.trim();
	});

	if (!projectId) return;

	// HOSTNAME GUARD: check BEFORE inserting the vendor tag. On a disallowed
	// host, exit silently — no vendor request, no console error.
	var hostname = window.location.hostname;
	if (allowedHosts.indexOf(hostname) === -1) return;

	// Mark as loaded BEFORE inserting the tag to prevent race-condition
	// double-loading.
	window.__clarityLoaderLoaded = true;

	// Insert the vendor tag asynchronously, exactly once.
	var tag = document.createElement('script');
	tag.async = true;
	tag.src = 'https://www.clarity.ms/tag/' + encodeURIComponent(projectId);
	var firstScript = document.getElementsByTagName('script')[0];
	if (firstScript && firstScript.parentNode) {
		firstScript.parentNode.insertBefore(tag, firstScript);
	} else {
		document.head.appendChild(tag);
	}
})();
