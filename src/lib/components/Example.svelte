<script lang="ts">
	import eyes from '#lib/assets/art/eyes.svg';
	import logo from '#lib/assets/art/logo.svg';
	import thumb from '#lib/assets/art/thumb.svg';
	import { links } from '#lib/links.ts';
	import Comment from './Comment.svelte';
	import DiffBlock, { type DiffLine } from './DiffBlock.svelte';
	import ExternalLink from './ExternalLink.svelte';
	import Icon from './Icon.svelte';

	// Real excerpt of the reviewed pull request, lines 287 to 290.
	const findingLines: DiffLine[] = [
		{ no: 287, code: '    for attempt in range(retries):', kind: 'add' },
		{ no: 288, code: '        try:', kind: 'add' },
		{
			no: 289,
			code: '            return await client.workflows.execute_workflow_async(**kwargs)',
			kind: 'add'
		},
		{ no: 290, code: '        except Exception:', kind: 'add', hit: true, cicada: true }
	];
</script>

<section class="example" id="example" aria-labelledby="example-title">
	<div class="wrap">
		<div class="section-head">
			<h2 id="example-title">What lands on your pull request</h2>
			<p>
				A real run on a public pull request of this project, on 29 December 2026. It took six
				minutes. The bot was called <code>mistral-review</code>, yours will have the name you give
				it.
			</p>
			<p>
				<ExternalLink href={links.demoPullRequest} label="Demo pull request" lastWord="(public)" />
			</p>
		</div>

		<ol class="thread">
			<li class="thread__item">
				<Comment>
					{#snippet header()}
						<b>Pull request author</b> <time datetime="2026-12-29T19:02:43Z">19:02 UTC</time>
					{/snippet}
					<div class="comment__body">
						<p class="mention"><code><span>@mistral-review</span> review</code></p>
						<p class="reaction">
							<img src={thumb} alt="Thumbs up" width="24" height="24" /> 1
						</p>
					</div>
				</Comment>
				<div class="thread__note">
					<h3>You ask</h3>
					<p>
						Mention the bot in a comment. It answers with <img
							src={eyes}
							alt="eyes"
							width="24"
							height="24"
						/>
						while it reads and <img src={thumb} alt="a thumbs up" width="24" height="24" /> when the run
						is over. The thumb is about the run, not about your code.
					</p>
				</div>
			</li>

			<li class="thread__item">
				<Comment>
					{#snippet header()}
						<img src={logo} alt="" width="16" height="16" /> <b>mistral-review</b>
						<span class="bot-tag">bot</span>
						<time datetime="2026-12-29T19:02:49Z">19:02 UTC</time>
					{/snippet}
					<div class="comment__body">
						<p class="comment__title">Mistral Review Summary: Completed</p>
						<dl class="status">
							<div>
								<dt>Review</dt>
								<dd>Code Review</dd>
							</div>
							<div>
								<dt>Status</dt>
								<dd class="status__done"><Icon name="check" /> Completed, 19:08</dd>
							</div>
							<div>
								<dt>Commit</dt>
								<dd><code>88041d0</code></dd>
							</div>
							<div>
								<dt>Trigger</dt>
								<dd>Comment by the author</dd>
							</div>
						</dl>
					</div>
				</Comment>
				<div class="thread__note">
					<h3>It says where it stands</h3>
					<p>
						One status comment arrives within seconds and changes in place: starting, running, then
						completed or failed.
					</p>
				</div>
			</li>

			<li class="thread__item">
				<Comment>
					{#snippet header()}
						<img src={logo} alt="" width="16" height="16" /> <b>mistral-review</b>
						<span class="bot-tag">bot</span>
						<span class="comment__file">
							<code>.agents/skills/capability-workflows/scripts/test_workflow.py</code>
						</span>
					{/snippet}
					<DiffBlock label="Excerpt of test_workflow.py, lines 287 to 290" lines={findingLines} />
					<div class="comment__body">
						<p class="comment__title">
							<b class="priority">P2</b> Do not retry ambiguous workflow starts without an execution ID
						</p>
						<p>
							This catches every exception from <code>execute_workflow_async</code> and retries with
							no <code>execution_id</code>. A timeout or connection failure can happen after Mistral
							accepted the start; the next attempt can then create a second execution and repeat
							workflow side effects. <span class="cut">[…]</span>
						</p>
						<p>
							Retry only explicitly identified registration-propagation errors, and use a stable
							caller-generated <code>execution_id</code> or reconcile the existing execution before repeating
							an ambiguous start.
						</p>
						<p>
							<ExternalLink
								href={links.demoInlineFinding}
								label="Full comment on"
								lastWord="GitHub"
							/>
						</p>
					</div>
				</Comment>
				<div class="thread__note">
					<h3>It points at the line</h3>
					<p>
						Each finding has a priority from P0 to P3, the reason it matters and a way to fix it.
						This one was right: the author fixed the retry loop in commit <code>9d6c632</code>.
					</p>
				</div>
			</li>

			<li class="thread__item">
				<Comment>
					{#snippet header()}
						<img src={logo} alt="" width="16" height="16" /> <b>mistral-review</b>
						<span class="bot-tag">bot</span>
						<time datetime="2026-12-29T19:08:40Z">19:08 UTC</time>
					{/snippet}
					<div class="comment__body">
						<p class="comment__title">Mistral Code Review</p>
						<p>
							<b>Verdict: CHANGES REQUESTED</b> | <b>Findings: 4</b> | <b>Commit:</b>
							<code>88041d09e4</code>
						</p>
						<p class="coverage">
							<Icon name="fog" /><span>
								<b>Coverage limited:</b> The core
								<code>apps/worker/src/worker/workflows/mistral_review</code> implementation and its tests
								were omitted by the context budget; filtering, GitHub collection, model analysis, and
								publication logic could not be reviewed.
							</span>
						</p>
						<p>
							<ExternalLink
								href={links.demoGeneralSummary}
								label="General review summary on"
								lastWord="GitHub"
							/>
						</p>
					</div>
				</Comment>
				<div class="thread__note">
					<h3>It admits what it skipped</h3>
					<p>
						This pull request had 124 files, too many for one run. The coverage line names the part
						nobody read. Look at it before you trust the verdict.
					</p>
				</div>
			</li>
		</ol>

		<div class="outcome">
			<div class="outcome__text">
				<h3>Four findings: three fixed, one wrong</h3>
				<p>Read it like a review from a colleague. Check a finding before you change the code.</p>
			</div>
			<ul class="outcome__list">
				<li>
					<b class="priority">P2</b><span>
						Make the deployment-secret PATCH schema consistent <code>README.md:153</code>
					</span><span class="outcome__result"><Icon name="check" /> Fixed</span>
				</li>
				<li class="is-wrong">
					<b class="priority">P2</b><span>
						Pass the configured Workflows URL to the test client <code>test_workflow.py:86</code>
					</span><span class="outcome__result"><Icon name="close" /> Wrong</span>
				</li>
				<li>
					<b class="priority">P2</b><span>
						Do not retry ambiguous workflow starts without an execution ID
						<code>test_workflow.py:290</code>
					</span><span class="outcome__result"><Icon name="check" /> Fixed</span>
				</li>
				<li>
					<b class="priority">P3</b><span>
						Import workflow files with their package context <code>test_workflow.py:102</code>
					</span><span class="outcome__result"><Icon name="check" /> Fixed</span>
				</li>
			</ul>
		</div>
	</div>
</section>

<style>
	.example {
		padding-block: calc(var(--section) - 2rem) var(--section);
		background: var(--sun);
	}

	.thread {
		position: relative;
		display: grid;
		gap: 2.5rem;
		margin-top: 3rem;
		padding-left: 1.5rem;
	}

	.thread::before {
		content: '';
		position: absolute;
		inset: 0 auto 0 0;
		width: calc(2 * var(--dot));
		background: var(--ink);
	}

	.thread__item {
		display: grid;
		gap: 1rem;
	}

	/* The connector from the thread rail to the comment (Comment's root). */
	.thread__item :global(.comment) {
		position: relative;
	}

	.thread__item :global(.comment)::before {
		content: '';
		position: absolute;
		top: 1rem;
		left: calc(-1.5rem - 2 * var(--dot) + 2 * var(--dot));
		width: calc(1.5rem - 2 * var(--dot));
		height: var(--dot);
		background: var(--ink);
	}

	.thread__note {
		display: grid;
		gap: 0.375rem;
		align-content: start;
		order: -1;
	}

	.outcome {
		display: grid;
		gap: 1.5rem;
		margin-top: 5rem;
	}

	.outcome__text {
		display: grid;
		gap: 0.75rem;
		align-content: start;
	}

	.outcome h3 {
		font: 400 2rem/2.25rem var(--display);
	}

	.outcome__list li {
		display: grid;
		grid-template-columns: auto minmax(0, 1fr);
		gap: 0.25rem 1rem;
		align-items: start;
		padding-block: 1rem;
		border-top: var(--dot) solid var(--ink);
	}

	.outcome__list .priority {
		background: var(--ink);
		color: var(--ivory);
	}

	.outcome__list code {
		display: block;
	}

	.outcome__result {
		display: flex;
		align-items: center;
		gap: 0.5rem;
		grid-column: 2;
		font-weight: 700;
	}

	.is-wrong .outcome__result {
		width: fit-content;
		padding-inline: 0.375rem 0.625rem;
		background: var(--crimson);
		color: #fff;
	}

	@media (min-width: 60rem) {
		.thread {
			gap: 3.5rem;
			margin-top: 4rem;
			padding-left: 3rem;
		}
		.thread__item {
			grid-template-columns: minmax(0, 1fr) 19rem;
			gap: 3rem;
		}
		.thread__item :global(.comment)::before {
			left: -3rem;
			width: calc(3rem - 2 * var(--dot));
		}
		.thread__note {
			order: 0;
			padding-top: 0.5rem;
		}
		.outcome {
			grid-template-columns: 22rem minmax(0, 1fr);
			gap: 4rem;
		}
		.outcome__list li {
			grid-template-columns: auto minmax(0, 1fr) 7.5rem;
		}
		.outcome__result {
			grid-column: auto;
		}
	}
</style>
