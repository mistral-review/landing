<script lang="ts">
	import Icon from './Icon.svelte';
</script>

<div class="assistant">
	<figure>
		<div class="assistant__window">
			<p class="assistant__bar"><span>127.0.0.1</span></p>
			<div class="assistant__body">
				<p class="assistant__title">Where should the worker run?</p>
				<dl>
					<div>
						<dt>Organization</dt>
						<dd>ada-labs</dd>
					</div>
					<div>
						<dt>Workspace</dt>
						<dd>code-reviews</dd>
					</div>
					<div>
						<dt>Worker</dt>
						<dd>mistral-review-worker</dd>
					</div>
					<div>
						<dt>Model</dt>
						<dd>mistral-5-flash</dd>
					</div>
				</dl>
				<p>This workspace will be billed.</p>
				<p class="assistant__choices"><span>Deploy here</span><span>Stop</span></p>
			</div>
		</div>
		<figcaption class="made-up">
			<Icon name="brush" /> Illustration. Invented screens; the real assistant may differ.
		</figcaption>
	</figure>
	<p>
		Stopped halfway? Run the same command again. Setup resumes at the same step and creates nothing
		twice.
	</p>
</div>

<style>
	.assistant {
		display: grid;
		gap: 1rem;
		max-width: 27rem;
		margin-top: 0.75rem;
	}

	.assistant figure {
		display: grid;
		gap: 1rem;
	}

	.assistant__window {
		border: 4px dashed var(--local-shade);
		background: #fff;
	}

	.assistant__bar {
		padding: 0.625rem 0.75rem;
		background: var(--local-shade);
	}

	.assistant__bar span {
		display: block;
		padding: 0.125rem 0.75rem;
		background: #fff;
		font: 400 1rem/1.625rem var(--code);
	}

	.assistant__body {
		display: grid;
		gap: 1rem;
		padding: 1.25rem;
	}

	.assistant__title {
		font-size: 1.25rem;
		font-weight: 700;
	}

	.assistant__body dl div {
		display: flex;
		flex-wrap: wrap;
		justify-content: space-between;
		gap: 0 1rem;
		padding-block: 0.375rem;
		border-top: 2px solid var(--sand);
	}

	.assistant__body dd {
		font-family: var(--code);
		font-size: 1rem;
	}

	.assistant__choices {
		display: flex;
		gap: 0.75rem;
	}

	.assistant__choices span {
		padding: 0.5rem 1rem;
		background: var(--sand);
		font-weight: 700;
	}

	.assistant__choices span:first-child {
		background: var(--local-shade);
		color: #fff;
	}
</style>
