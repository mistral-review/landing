<div class="wrap limits" id="limits">
	<h2>What it can't see</h2>
	<dl>
		<div>
			<dt>It reads, it doesn't run</dt>
			<dd>
				No clone, no build, no test, no access to your servers. Keep your test suite and your
				scanners.
			</dd>
		</div>
		<div>
			<dt>It sees the change, not the project</dt>
			<dd>
				The model gets the diff, the files it touches and your <code>AGENTS.md</code>. Nothing else
				from the repository.
			</dd>
		</div>
		<div>
			<dt>It reads big pull requests in part</dt>
			<dd>What doesn't fit is left out, and the summary says which part.</dd>
		</div>
		<div>
			<dt>It can be wrong</dt>
			<dd>One of the four findings above was. Another real problem may have gone unnoticed.</dd>
		</div>
		<div>
			<dt>Security mode is not an audit</dt>
			<dd>It is a static read of one change. It doesn't replace a penetration test.</dd>
		</div>
	</dl>
</div>

<style>
	.limits {
		display: grid;
		gap: 2rem;
		margin-top: var(--section);
	}

	.limits dl {
		display: grid;
		gap: 1.75rem 3rem;
	}

	.limits dt {
		font-size: 1.25rem;
		font-weight: 700;
		line-height: 1.4;
	}

	@media (min-width: 60rem) {
		.limits {
			grid-template-columns: 22rem minmax(0, 1fr);
			gap: 4rem;
		}
		.limits dl {
			grid-template-columns: 1fr 1fr;
		}
	}
</style>
