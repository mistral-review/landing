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
// (https://learn.microsoft.com/en-us/clarity/clarity-consent-api-v2). The
// confirmed model (issue #13) is cookieless denied mode: analytics and
// ad-storage cookies are denied by default on every visit. Consent is never
// implicitly GRANTED — this default-denied call is not a visitor's explicit
// choice, and no visitor banner or opt-in is part of the model.
(window.clarity =
	window.clarity ||
	function () {
		(window.clarity.q = window.clarity.q || []).push(arguments);
	})('consentv2', { ad_Storage: 'denied', analytics_Storage: 'denied' });
