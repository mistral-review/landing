<script lang="ts">
	import {
		trackDocLinkClick,
		trackReleaseLinkClick,
		trackSetupGuideClick,
		trackSourceLinkClick,
		type DocName
	} from '#lib/services/clarity.service.ts';
	import Icon from './Icon.svelte';

	interface Props {
		href: string;
		/** Link text before the last word. */
		label: string;
		/** Last word, kept on the same line as the external mark. */
		lastWord: string;
		/**
		 * Analytics category for the click event. Categorical only: the URL
		 * itself is never sent. Omitted for untracked links.
		 */
		tracking?:
			| { type: 'setup-guide' }
			| { type: 'source'; location: 'hero' | 'header' | 'footer' }
			| { type: 'release'; target: 'cli' | 'workflow' }
			| { type: 'doc'; doc: DocName };
	}

	let { href, label, lastWord, tracking }: Props = $props();

	/** Fire the categorical analytics event for the click. */
	function trackClick(): void {
		if (!tracking) return;
		if (tracking.type === 'setup-guide') trackSetupGuideClick();
		else if (tracking.type === 'source') trackSourceLinkClick(tracking.location);
		else if (tracking.type === 'release') trackReleaseLinkClick(tracking.target);
		else if (tracking.type === 'doc') trackDocLinkClick(tracking.doc);
	}
</script>

<a class="link-out" {href} onclick={trackClick}>
	{label} <span class="nowrap">{lastWord}<Icon name="external" /></span>
</a>
