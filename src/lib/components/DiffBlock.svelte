<script module lang="ts">
	export interface DiffLine {
		/** Line number shown in the gutter. */
		no: number;
		/** Code of the line, leading spaces included. */
		code: string;
		/** diff__add / diff__del colouring; "context" lines get none. */
		kind?: 'context' | 'add' | 'del';
		/** Highlighted line the finding points at. */
		hit?: boolean;
		/** Show the cicada marker on this line. */
		cicada?: boolean;
	}
</script>

<script lang="ts">
	import cicada from '#lib/assets/art/cicada.svg';

	interface Props {
		/** Accessible name of the scrollable region. */
		label: string;
		lines: DiffLine[];
		/** Renders the "Suggested change" label above the lines. */
		suggestion?: boolean;
	}

	let { label, lines, suggestion = false }: Props = $props();
</script>

<!-- svelte-ignore a11y_no_noninteractive_tabindex (a scrollable region must be focusable so keyboard users can scroll it sideways) -->
<div
	class={['diff', { 'diff--suggestion': suggestion }]}
	role="region"
	aria-label={label}
	tabindex="0"
>
	{#if suggestion}
		<p>Suggested change</p>
	{/if}
	<ol class="diff__lines">
		{#each lines as line (line)}
			<li
				class={[
					{
						diff__add: line.kind === 'add',
						diff__del: line.kind === 'del',
						diff__hit: line.hit === true
					}
				]}
			>
				<span class="diff__no">{line.no}</span><code>{line.code}</code>{#if line.cicada}<img
						class="diff__cicada"
						src={cicada}
						alt=""
						width="28"
						height="34"
					/>{/if}
			</li>
		{/each}
	</ol>
</div>

<style>
	/* Scrolls sideways on phones: keeps tabindex="0", role="region" and a label. */
	.diff {
		overflow-x: auto;
		background: var(--cream);
		font: 400 0.84375rem/1.75rem var(--code);
	}

	.diff:focus-visible {
		outline-offset: -4px;
	}

	.diff__lines {
		width: max-content;
		min-width: 100%;
	}

	.diff__lines li {
		display: flex;
		align-items: center;
		padding-right: 1rem;
		white-space: pre;
	}

	.diff__lines code {
		font-size: inherit;
	}

	.diff__no {
		flex: none;
		width: 2.5rem;
		padding-right: 0.5rem;
		color: var(--slate);
		text-align: right;
	}

	.diff__lines code::before {
		content: '  ';
	}

	.diff__add {
		background: var(--wheat);
	}

	.diff__add code::before {
		content: '+ ';
	}

	.diff__del {
		background: #ffd9cc;
	}

	.diff__del code::before {
		content: '- ';
	}

	.diff__hit {
		background: var(--sun-lit);
	}

	.diff__cicada {
		margin: -0.25rem 0 -0.25rem 0.75rem;
		transform: rotate(90deg);
	}

	.diff--suggestion p {
		padding: 0.25rem 1rem;
		background: var(--sand);
		font: 700 1rem/1.5 var(--body);
	}

	@media (min-width: 40rem) {
		.diff {
			font-size: 0.9375rem;
		}
		.diff__no {
			width: 3.25rem;
			padding-right: 0.75rem;
		}
	}
</style>
