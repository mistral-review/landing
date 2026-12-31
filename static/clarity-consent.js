// Microsoft Clarity consent bootstrap (ConsentV2), served same-origin so the
// hash-based CSP allows it under script-src 'self' without any inline script.
//
// Loaded BEFORE the asynchronous Clarity tag (see src/routes/+layout.svelte):
// as a classic (non-async) script it executes during parsing, while the tag
// script is async and runs only after its download completes. The queue stub
// below therefore always exists before the vendor script arrives, and the
// vendor script replays the queued calls once it initializes.
//
// Default is DENIED for both categories, per Microsoft's ConsentV2 guidance
// (https://learn.microsoft.com/en-us/clarity/clarity-consent-api-v2): no
// analytics or ad-storage consent is enabled implicitly. A future consent
// banner can call window.clarity('consentv2', { analytics_Storage: 'granted',
// ad_Storage: 'denied' }) after an explicit user choice; see
// src/lib/services/clarity.service.ts (setConsent).
(window.clarity =
	window.clarity ||
	function () {
		(window.clarity.q = window.clarity.q || []).push(arguments);
	})('consentv2', { ad_Storage: 'denied', analytics_Storage: 'denied' });
