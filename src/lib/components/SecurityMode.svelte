<script lang="ts">
	import logo from '#lib/assets/art/logo.svg';
	import { links } from '#lib/links.ts';
	import Comment from './Comment.svelte';
	import DiffBlock, { type DiffLine } from './DiffBlock.svelte';
	import ExternalLink from './ExternalLink.svelte';
	import Icon from './Icon.svelte';

	// Invented for the page, and labelled as such on the page.
	const sampleLines: DiffLine[] = [
		{ no: 40, code: '@router.get("/invoices/{id}")' },
		{ no: 41, code: 'def read_invoice(id: str, session: Session):' },
		{ no: 42, code: '    return get_invoice(id)', kind: 'add', hit: true, cicada: true }
	];

	const suggestionLines: DiffLine[] = [
		{ no: 42, code: '    return get_invoice(id)', kind: 'del' },
		{ no: 42, code: '    return get_invoice(id, org_id=session.org_id)', kind: 'add' }
	];
</script>

<section class="security" id="security" aria-labelledby="security-title">
	<div class="wrap security__grid">
		<div class="section-head">
			<h2 id="security-title">Add one word for a security review</h2>
			<p>
				The <code>security</code> mode follows untrusted input through the change, from where it enters
				to where it does damage. It reports only what the code in front of it can prove.
			</p>
		</div>

		<div class="security__real">
			<h3>A real run</h3>
			<Comment>
				{#snippet header()}
					<b>Pull request author</b> <time datetime="2026-12-29T19:29:41Z">19:29 UTC</time>
				{/snippet}
				<div class="comment__body">
					<p class="mention"><code><span>@mistral-review</span> security</code></p>
				</div>
			</Comment>
			<Comment>
				{#snippet header()}
					<img src={logo} alt="" width="16" height="16" /> <b>mistral-review</b>
					<span class="bot-tag">bot</span>
					<time datetime="2026-12-29T19:31:09Z">19:31 UTC</time>
				{/snippet}
				<div class="comment__body">
					<p class="comment__title">Mistral Security Review</p>
					<p>
						<b>Verdict: INCONCLUSIVE</b> | <b>Findings: 0</b> | <b>Commit:</b>
						<code>9d6c63235a</code>
					</p>
					<p class="coverage">
						<Icon name="fog" /><span>
							<b>Coverage limited:</b> The supplied context states that current file content was
							capped at 100 files and that the total context budget was reached.
							<span class="cut">[…]</span>
						</span>
					</p>
					<p>
						<ExternalLink
							href={links.demoSecuritySummary}
							label="Security review summary on"
							lastWord="GitHub"
						/>
					</p>
				</div>
			</Comment>
			<p>
				Same pull request, a minute and a half. The code that mattered most didn't fit in the
				context, so the bot refused to call it safe.
			</p>
		</div>

		<figure class="security__sample">
			<figcaption>
				<h3>What a finding looks like</h3>
				<p class="made-up">
					<Icon name="brush" /> Illustration. This code and this finding are invented.
				</p>
			</figcaption>
			<Comment dashed>
				{#snippet header()}
					<b>your-bot</b>
					<span class="bot-tag">bot</span>
					<span class="comment__file"><code>api/invoices.py</code></span>
				{/snippet}
				<DiffBlock label="Invented code sample, lines 40 to 42" lines={sampleLines} />
				<div class="comment__body">
					<p class="comment__title">
						<b class="priority priority--high">P1</b> Check the tenant before returning the invoice
					</p>
					<p>
						Any signed-in user can read another company's invoice by changing the id in the URL.
						Nothing between the route and the query compares the invoice with the session.
					</p>
					<p>Severity: high | CWE: CWE-639</p>
					<DiffBlock label="Invented suggested change" lines={suggestionLines} suggestion />
				</div>
			</Comment>
		</figure>
	</div>
</section>

<style>
	.security {
		padding-block: var(--section);
		background: var(--tangerine);
	}

	.security__grid {
		display: grid;
		gap: 3rem;
	}

	.security__real,
	.security__sample {
		display: grid;
		gap: 1.25rem;
		align-content: start;
		min-width: 0;
	}

	.security__sample figcaption {
		display: grid;
		gap: 0.75rem;
	}

	@media (min-width: 60rem) {
		.security__grid {
			grid-template-columns: minmax(0, 5fr) minmax(0, 6fr);
			gap: 3.5rem 4rem;
		}
		.security .section-head {
			grid-column: 1 / -1;
		}
	}
</style>
