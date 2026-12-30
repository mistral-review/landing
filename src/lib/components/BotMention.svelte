<script lang="ts">
	import { botHandle } from '#lib/mention.ts';
	import CopyCommand from './CopyCommand.svelte';

	// The value stays in this component: no storage, no URL, no request.
	let appName = $state('my-team-review');
	let handle = $derived(botHandle(appName));
	let reviewComment = $derived(`@${handle} review`);
	let securityComment = $derived(`@${handle} security`);
</script>

<div class="bot-name">
	<label for="bot-name">Name of your GitHub App</label>
	<input
		id="bot-name"
		type="text"
		bind:value={appName}
		maxlength="34"
		autocomplete="off"
		autocapitalize="none"
		spellcheck="false"
		aria-describedby="bot-name-help"
	/>
	<p id="bot-name-help" class="bot-name__help">
		Type it here to get the comments to paste. It stays on this page.
	</p>
	{#key reviewComment}
		<CopyCommand command={reviewComment} name="review" kind="comment" />
	{/key}
	{#key securityComment}
		<CopyCommand command={securityComment} name="security" kind="comment" />
	{/key}
</div>

<style>
	.bot-name {
		display: grid;
		gap: 0.375rem;
		max-width: 28rem;
		margin-top: 0.5rem;
	}

	.bot-name label {
		font-weight: 700;
	}

	.bot-name input {
		width: 100%;
		min-height: 3rem;
		padding: 0.5rem 0.75rem;
		border: 4px solid var(--ink);
		border-radius: 0;
		background: #fff;
		color: var(--ink);
		font: 400 1.125rem/1.4 var(--code);
	}

	.bot-name__help {
		font-size: 1rem;
		line-height: 1.4;
	}
</style>
