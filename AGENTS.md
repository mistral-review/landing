# AGENTS.md

Static landing site for Mistral Review: SvelteKit (TypeScript) with
`@sveltejs/adapter-static`, packaged with pnpm. Two build targets share the
source, selected with the `BASE_PATH` environment variable (see
`src/lib/site.ts`): the GitHub Pages project site under `/landing/` (default,
manual fallback) and the production root site `https://mistral-review.com/`
(`BASE_PATH=/`, Scaleway Object Storage + Edge Services).

## Commands

- `pnpm install`: install dependencies (Node `>=22.17`, pnpm pinned by
  `packageManager` in `package.json`).
- `pnpm dev`: dev server on <http://localhost:5173/landing/>.
- `pnpm format` / `pnpm format:check`: format / verify formatting with
  Prettier. Run `pnpm format` before committing.
- `pnpm lint`: ESLint, zero warnings (`--max-warnings 0`).
- `pnpm check`: `svelte-kit sync` + `svelte-check` type checking.
- `pnpm build`: prerender the `/landing/` build into `build/`.
- `pnpm build:root`: prerender the production root build (`BASE_PATH=/`).
- `pnpm test`: Playwright tests (`tests/landing.spec.ts`, desktop + mobile
  projects on Chromium and WebKit) against the `/landing/` build. Install
  both browsers once: `pnpm exec playwright install chromium webkit`
  (`pnpm test:install` installs only Chromium).
- `pnpm test:root`: the same tests against the root build (`BASE_PATH=/`).
- `pnpm test:analytics`: analytics tests (`tests/analytics.spec.ts`, config
  `playwright.analytics.config.ts`) against a build with a **fixture** Clarity
  project ID, localhost in the allowed-host list, and fully offline mocked
  vendor — no real Clarity endpoint contacted.
- `pnpm test:analytics-guard`: hostname-guard tests
  (`tests/analytics-guard.spec.ts`, config
  `playwright.analytics-guard.config.ts`) against a build with a **fixture**
  Clarity project ID but **default** allowed hosts (production only). Served
  on localhost, asserts the runtime loader inserts zero vendor tags, zero
  vendor requests, zero events — the blocker regression test.

Both analytics configs are fail-closed contained by construction: they start
`scripts/deny-all-proxy.mjs` themselves (webServer, `reuseExistingServer:
false`, port 8877) and always set `use.proxy` — no environment switch.
`scripts/containment-global-setup.ts` verifies proxy identity before any
browser launches; `scripts/containment-global-teardown.ts` fails the run on
any denied external request recorded in the per-run log (`proxy-logs/`,
gitignored), on a missing/unreadable log, or when no log was recorded —
even in otherwise passing suites, without masking test failures. See the
README "Analytics → Tests" section and
`scripts/verify-containment-browser.mjs` (standalone real-browser proof).

- `pnpm validate:workflows`: offline lint of `.github/workflows/` (pinned
  SHAs, permissions, deploy gates, secret scoping, required check name).

Before opening a PR, run the checks CI runs:

1. `pnpm format:check` (fix formatting with `pnpm format`).
2. `pnpm lint`.
3. `pnpm check`.
4. `pnpm build` and `pnpm build:root`.
5. `pnpm test` and `pnpm test:root`. CI does not run `pnpm test:root`:
   on the root target it runs the build, analytics suites and dry-runs.
6. `pnpm test:analytics` and `BASE_PATH=/ pnpm test:analytics`.
7. `pnpm test:analytics-guard` and `BASE_PATH=/ pnpm test:analytics-guard`.
8. `pnpm validate:workflows`.
9. Smoke-test the root build locally, as CI's last step does — the
   script retries with backoff, so it can run right after the preview
   starts. The suites above rewrite `build/`, so redo the root build
   just before:

   ```bash
   pnpm build:root
   BASE_PATH=/ pnpm preview --port 4180 --strictPort &
   SERVER_PID=$!
   node scripts/smoke-test.mjs --url http://localhost:4180/ --expect-canonical https://mistral-review.com/
   kill $SERVER_PID
   ```

CI also runs actionlint, zizmor, OpenTofu/tflint and offline deploy
dry-runs — only useful locally when touching workflows or `infra/`.

## Pull requests and releases

- CI runs on pull requests targeting `main` and on pushes to `main`, not
  on a branch push alone: open a PR to get the checks.
- The required check is `Verify (format, types, build, tests)`; a ruleset
  on `main` enforces it and blocks force pushes and deletion.
- PRs are squash-merged with a Conventional Commits title
  (`<type>(<scope>): <description>`).
- A merge deploys nothing: deployments are manual — both deploy workflows
  are `workflow_dispatch`-only (from `main`, typing `DEPLOY`).

## Repository layout

- `src/routes/`: pages and layouts (`+page.svelte`, `+layout.svelte`), plus the
  prerendered `robots.txt/+server.ts` and `sitemap.xml/+server.ts` endpoints.
- `src/lib/`: shared modules — `links.ts` (every external URL), `commands.ts`
  (CLI commands shown on the site), `site.ts` (build targets, base-path
  resolution, absolute-URL helpers — pure, Node-safe), `target.ts` (base path
  of the current build, injected by Vite `define`; app code only),
  `analytics.ts` (Clarity project ID injected by Vite `define`; pure,
  Node-safe), `services/clarity.service.ts` (typed analytics event helpers),
  `components/`, `assets/` (art and fonts).
- `src/app.css`: global styles and the `@font-face` declarations.
- `static/`: files copied verbatim into the build, including
  `static/licenses/` (OFL license texts of the bundled fonts).
- `tests/`: Playwright specs; they derive the base path and expected canonical
  URL from `BASE_PATH` like the build does.
- `scripts/`: Node scripts run by CI and the deploy workflow —
  `upload-site.mjs` (ordered S3 upload, `--dry-run` simulates),
  `invalidate-edge.mjs` (Scaleway Edge Services purge API, `--wait` polls the
  purge status until completion with a bounded timeout, `--dry-run`
  simulates), `smoke-test.mjs` (HTTP smoke test, bounded exponential-backoff
  retries), `validate-workflows.mjs` (offline workflow lint).
- `.github/workflows/`: `ci.yml` (verify + offline validation, including the
  OpenTofu stack: `infra/` copied to a temp dir, then `tofu fmt -check`,
  `tofu init -backend=false`, `tofu validate`, `tofu test` with the mocked
  provider and the dummy `TF_VAR_application_id=00000000-0000-0000-0000-000000000000`
  — no cloud contact, never real identifiers or credentials), `deploy-pages.yml`
  (Pages fallback), `deploy-scaleway.yml` (production, gated; the deploy-infra
  job preflights nonempty credentials and a valid UUID, and maps
  `TF_VAR_application_id` from the `SCW_APPLICATION_ID` repository variable —
  this job only — for the fail-closed infra variable; the invalidate step waits
  for the purge to complete and the smoke step retries with backoff to cover
  DNS/TLS propagation on first deploy). See the README "Production deployment
  (Scaleway)" section for the setup (environment `production`, repository
  variables) and the pipeline.
- `infra/`: OpenTofu stack managed by a parallel workstream — do not edit,
  format or stage it.

## Review context

- The product is a public static site: review it on desktop and mobile,
  on Chromium and WebKit, for both build targets (`/landing/` and `/`).
- What matters in review: a broken page, a wrong external URL or CLI
  command displayed (`src/lib/links.ts`, `src/lib/commands.ts`), data
  collection that is not announced, an exposed secret.
- The test tooling (containment proxy, workflow lint, deploy scripts) is
  not the product — the shipped artifact is the static build in `build/`.

## Rules

- Formatting follows `.prettierrc`: tabs, single quotes, no trailing
  commas, print width 100. CI runs `pnpm format:check`.
- Every external URL lives in `src/lib/links.ts` and every CLI command
  shown on the site in `src/lib/commands.ts`: edit those files, not the
  components. Every absolute URL the site emits (canonical, Open Graph,
  robots.txt, sitemap.xml) comes from the helpers in `src/lib/site.ts`:
  each build target canonicalizes to itself.
- The site is static and collects nothing **by default**: do not add
  trackers, cookies, API keys, or secrets of any kind. **Exception
  (issue #13, v0.3.0):** Microsoft Clarity landing-page analytics
  is supported behind the `PUBLIC_CLARITY_PROJECT_ID` build-time variable
  — disabled by default, enabled only by the maintainer at build time,
  cookieless denied mode (ConsentV2: analytics and
  advertising cookies denied by default on every visit), strict CSP,
  categorical event labels only, runtime hostname-gated loader. See the
  README "Analytics" section and `src/lib/analytics.ts` /
  `src/lib/services/clarity.service.ts`. This exception is
  maintainer-authorized for v0.3.0; the default remains no-collection.
  The Clarity project ID is public; the Data Export API token is private
  and must never appear in this repository.
- Automated tests never contact a real external service, even with a fake
  identifier: they use the existing mocks, fixtures and deny-all proxy.
- Workflows: pin every action to a full 40-character commit SHA, keep
  top-level permissions read-only, and never reference the `secrets`
  context in build/validate jobs — secrets are scoped to the `production`
  GitHub environment and only the cloud jobs (deploy-infra, upload,
  invalidate) declare it. `TF_VAR_application_id` (the fail-closed infra
  variable that identifies the IAM application principal for the bucket
  policy) is mapped from the `SCW_APPLICATION_ID` repository variable in
  the `deploy-infra` job only — it is a public identifier, never a secret;
  everywhere else (mocked CI tests) it is a dummy UUID literal, never a
  real identifier. The `SCW_ACCESS_KEY`/`SCW_SECRET_KEY` secrets
  authenticate the Scaleway provider and the S3 state backend only. Deploy
  workflows are `workflow_dispatch`-only
  with main-ref and confirmation-word validation. Run
  `pnpm validate:workflows` after editing any workflow; CI enforces the
  same rules offline.
- `BASE_PATH` selects the build target: unset = `/landing` (Pages
  fallback), `/` = production root. `vite preview` re-reads the config,
  so set `BASE_PATH` on the preview command too when serving a root build.
- Governance files (`LICENSE`, `SECURITY.md`, `CONTRIBUTING.md`,
  `CODE_OF_CONDUCT.md`, `THIRD_PARTY_NOTICES.md`, `.github/`) are
  maintainer-managed; propose changes through a pull request, and see
  [CONTRIBUTING.md](CONTRIBUTING.md) for the checks to run.

## Fonts and third-party notices

- Bourrasque (`src/lib/assets/fonts/bourrasque.woff2`) is an original pixel
  font created for this project and is covered by the project license.
- Atkinson Hyperlegible Next and Atkinson Hyperlegible Mono are
  third-party fonts under the SIL Open Font License 1.1. Their license
  texts must stay distributed with the site in `static/licenses/` (copied
  into `build/licenses/` at build time). Do not modify, subset, or rename
  these font files without complying with the OFL (reserved font names).
- See [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) for the full
  inventory before adding, replacing, or modifying any font or artwork.
