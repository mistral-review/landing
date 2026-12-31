# Mistral Review — landing site

Static landing site for Mistral Review, built with SvelteKit (TypeScript, pnpm) and
`@sveltejs/adapter-static`. The same source builds two targets, selected at build
time with the `BASE_PATH` environment variable (see `src/lib/site.ts`):

- the **GitHub Pages project site** under `/landing/`
  (`https://mistral-review.github.io/landing/`) — the default build and the manual
  fallback, published by `.github/workflows/deploy-pages.yml`;
- the **production root site** (`https://mistral-review.com/`, `BASE_PATH=/`),
  published to Scaleway Object Storage behind an Edge Services pipeline by
  `.github/workflows/deploy-scaleway.yml`.

Phase 2 scope (design integration): the design mockup created in `design/` by a
parallel workstream is integrated as native Svelte components — pixel art, local
fonts, windsock hero and path diagram, desktop and mobile compositions, copy
commands with a manual fallback, keyboard and no-JavaScript support. All content
is in English.

## Quick start

```sh
pnpm install
pnpm dev # http://localhost:5173/landing/
```

## Scripts

| Command                   | Description                                             |
| ------------------------- | ------------------------------------------------------- |
| `pnpm dev`                | Dev server, served from the `/landing/` base path       |
| `pnpm build`              | Prerender the static site into `build/` (`/landing/`)   |
| `pnpm build:root`         | Prerender the production root build (`BASE_PATH=/`)     |
| `pnpm preview`            | Serve the production build locally                      |
| `pnpm check`              | `svelte-kit sync` + `svelte-check` type checking        |
| `pnpm format`             | Format all files with Prettier                          |
| `pnpm format:check`       | Check formatting without writing                        |
| `pnpm lint`               | Run ESLint; warnings fail the check                     |
| `pnpm test`               | Playwright tests against the `/landing/` build          |
| `pnpm test:root`          | Playwright tests against the root build (`BASE_PATH=/`) |
| `pnpm test:install`       | Install the Chromium browser used by Playwright         |
| `pnpm validate:workflows` | Offline lint of the GitHub Actions workflows            |

`build:root`, `test:root` and the `BASE_PATH` variable use POSIX shell syntax
(macOS, Linux, CI); on Windows set the environment variable another way.
WebKit is also required for the full test matrix:
`pnpm exec playwright install webkit`.

## Project structure

- `vite.config.ts` — SvelteKit 3 configuration: `adapter-static` output into
  `build/` and `paths.base` resolved from `BASE_PATH` (`/landing` by default,
  empty for the production root build). Also injects the base path into app
  code through Vite `define` (`__SITE_BASE_PATH__`), because `$app/paths` no
  longer exposes `base` in SvelteKit 3.
- `src/lib/site.ts` — the two build targets, the base-path resolution and every
  absolute-URL helper (canonical, Open Graph, robots.txt, sitemap.xml). Pure
  module: safe to import from app code, Vite config and tests.
- `src/lib/target.ts` — the base path of the current build, read from the
  injected `__SITE_BASE_PATH__`. App code only; Node-side code uses
  `resolveBasePath` from `site.ts` instead.
- `src/lib/links.ts` — every external URL of the site, centralized so the
  migration to the `mistral-review` GitHub organization only requires editing
  this file. Also holds `released`, the single boolean that drives every
  release-dependent block (true since the first CLI release; there is
  deliberately no URL parameter to simulate either state).
- `src/lib/commands.ts` — the copyable install text shown on the site: the CLI
  commands (install scripts for Linux/macOS and Windows PowerShell, `setup`,
  `update`, `doctor`, `uninstall`) and the AI-agent install prompt, centralized
  the same way. `update` carries the `--release-version X.Y.Z` flag the CLI
  requires. The install-script and guide URLs live in `links.ts`; the commands
  and the prompt are composed from them. The setup section presents the two
  install methods (Terminal and AI agent) with equal visibility at the entry of
  the journey.
- `src/lib/mention.ts` — turns a GitHub App name into its bot handle.
- `src/lib/components/` — one component per page section (`Hero`, `Example`,
  `SecurityMode`, `Verdicts`, `Limits`, `Path`, `DataSheet`, `Setup`, `Cost`,
  `Faq`, `SiteHeader`, `SiteFooter`, `ReleaseStrip`) plus the shared ones
  (`CopyCommand`, `Comment`, `DiffBlock`, `Icon`, `IconSprite`, `ExternalLink`,
  `ReviewCard`, `AssistantPreview`, `BotMention`). Each component keeps its own
  layout styles; tokens, fonts and shared utilities live in `src/app.css`.
- `src/lib/assets/` — the pixel art and the fonts, imported so Vite rewrites
  their URLs with the `/landing` base path.
- `static/licenses/` — the SIL Open Font License texts of the bundled Atkinson
  fonts, copied into `build/licenses/`; see `THIRD_PARTY_NOTICES.md`.
- `src/routes/+page.svelte` — single landing page composing the sections.
- `src/routes/robots.txt/+server.ts` and `src/routes/sitemap.xml/+server.ts` —
  prerendered endpoints generating `build/robots.txt` and `build/sitemap.xml`
  with target-aware absolute URLs (they replace the former static
  `static/robots.txt`).
- `tests/landing.spec.ts` + `playwright.config.ts` — Playwright tests run on
  four projects (desktop and mobile, Chromium and WebKit) against the
  production build served at the base path of the current target
  (`/landing/` by default, `/` with `BASE_PATH=/`).
- `scripts/upload-site.mjs` — ordered S3 upload of a build (immutable assets
  first, HTML last, correct MIME and cache headers, never any delete);
  `--dry-run` simulates it offline.
- `scripts/invalidate-edge.mjs` — Edge Services cache purge through the
  official Scaleway API; `--wait` polls the purge status until completion
  (bounded); `--dry-run` simulates it offline.
- `scripts/smoke-test.mjs` — HTTP smoke test of a deployed (or local) site,
  with bounded exponential-backoff retries (DNS/TLS propagation on first
  deploy).
- `scripts/validate-workflows.mjs` — offline lint of the workflow files
  (pinned action SHAs, read-only top-level permissions, manual-dispatch-only
  deploy workflows, no secrets in build jobs, secrets only inside the
  `production` environment, `TF_VAR_application_id` from the
  `SCW_APPLICATION_ID` repository variable in `deploy-infra` only and as a
  dummy UUID literal everywhere else, required CI check name).
- `.github/workflows/ci.yml` — verification on pushes to `main` and pull
  requests, plus the offline deployment-pipeline validation.
- `.github/workflows/deploy-pages.yml` — Pages publication, `workflow_dispatch`
  only.
- `.github/workflows/deploy-scaleway.yml` — production publication to
  Scaleway, `workflow_dispatch` only, gated (see below).
- `infra/` — the OpenTofu stack (Object Storage bucket, Edge Services
  pipeline, DNS), managed by a parallel workstream; see `infra/README.md`.

## GitHub Pages

The default build uses `paths.base = '/landing'` (BASE_PATH unset, see
`vite.config.ts`), so the project site is served from
`https://mistral-review.github.io/landing/`. The same base path applies in dev,
in preview and in the Playwright `webServer`.

Publication is manual only:

1. In the repository settings, set **Pages → Source** to **GitHub Actions** (one-time
   setup, required before the first dispatch).
2. Run the **Deploy GitHub Pages** workflow from the Actions tab
   (`workflow_dispatch`), **from the `main` branch**: the validation job refuses
   any other ref, so manual deployment is limited to `main`.
3. Type exactly `DEPLOY` in the `confirmation` input. Any other value fails the
   validation job and nothing is built or published.

The publish job re-runs formatting, type checks, tests and the build before
uploading the `build/` artifact. Optionally protect the `github-pages` environment
with required reviewers for a second human validation.

## Production deployment (Scaleway)

The production site `https://mistral-review.com/` is built with `BASE_PATH=/`
(root base path, canonical URL `https://mistral-review.com/`) and published by
`.github/workflows/deploy-scaleway.yml`. The GitHub Pages site stays live and
unchanged as the fallback: nothing in this workflow touches it, and rolling
back means re-dispatching **Deploy GitHub Pages** (or simply doing nothing —
Pages never went down).

### One-time setup

1. Create the GitHub environment **`production`** (Settings → Environments) and
   add the two secrets, scoped to that environment only:
   - `SCW_ACCESS_KEY` — Scaleway IAM access key (used only to authenticate
     the Scaleway provider and the S3 state backend);
   - `SCW_SECRET_KEY` — Scaleway IAM secret key (also the `X-Auth-Token` of the
     Edge Services API).

   Optionally require reviewers on the environment for a second human gate.

2. Add the four **repository variables** (Settings → Variables → Actions):
   - `SCW_STATE_BUCKET` — name of the pre-existing, private Scaleway Object
     Storage bucket (fr-par) holding the OpenTofu state, separate from the site
     bucket;
   - `SCW_DEFAULT_PROJECT_ID` — Scaleway project ID;
   - `SCW_DEFAULT_ORGANIZATION_ID` — Scaleway organization ID;
   - `SCW_APPLICATION_ID` — UUID of the Scaleway IAM application that runs
     OpenTofu and the CI file sync. Mapped to `TF_VAR_application_id` on the
     `deploy-infra` job only: the infra stack requires it (fail-closed) to
     build the `application_id:<UUID>` admin principal of the bucket policy
     statements directly — no IAM API key lookup, so the application needs no
     permission on the IAM API. It is a public identifier, not a secret.
3. The DNS zone for `mistral-review.com` must already exist at Scaleway Domains
   (the stack looks it up read-only and creates the apex ALIAS record); see
   `infra/README.md` for the full infrastructure bootstrap.

### How a deployment runs

Manual dispatch only, from `main`, typing exactly `DEPLOY`. The pipeline is
ordered and each stage fails safely (any error stops the run; the Pages
fallback is never affected):

1. **validate** — refuses any ref but `main`, any confirmation word but
   `DEPLOY`, and any missing repository variable. No cloud contact.
2. **build** — no secrets: format, types, browser tests on both targets
   (`/landing/` then root), workflow lint, upload simulation, then the root
   build uploaded as an immutable artifact named `site-root-<sha>-<attempt>`.
3. **deploy-infra** (`environment: production`) — a preflight step first
   aborts the run if any credential is empty or `TF_VAR_application_id` is
   not a valid UUID (only variable names are printed, never values). Then
   OpenTofu 1.13.14 (pinned, checksum-verified) initializes the **partial
   S3 backend** of `infra/` with
   `tofu init -backend-config="bucket=$SCW_STATE_BUCKET" -backend-config="region=fr-par"`.
   The backend block itself (see `infra/backend.tf`) pins the Scaleway endpoint
   `https://s3.fr-par.scw.cloud`, `force_path_style` and the skip flags; the
   workflow only injects the bucket (and the region, identical to the block).
   Credentials: the S3 backend reads `AWS_ACCESS_KEY_ID`/`AWS_SECRET_ACCESS_KEY`
   mapped from the `SCW_ACCESS_KEY`/`SCW_SECRET_KEY` secrets; the Scaleway
   provider reads `SCW_ACCESS_KEY`/`SCW_SECRET_KEY` and
   `SCW_DEFAULT_PROJECT_ID`/`SCW_DEFAULT_ORGANIZATION_ID` from the repository
   variables — these two secrets authenticate the provider and the backend
   only. `TF_VAR_application_id` (from the `SCW_APPLICATION_ID` repository
   variable, this job only) feeds the REQUIRED fail-closed `application_id`
   variable of the stack: the bucket policy admin principal is built directly
   from it in the documented `application_id:<UUID>` format, with no
   `scaleway_iam_api_key` data source lookup (the IAM application needs no
   permission on the IAM API), and the variable validations plus a lifecycle
   precondition block the plan if the UUID is missing or malformed.
   Then `tofu plan` + `tofu apply` of the saved plan, and the
   outputs `site_bucket`, `pipeline_id`, `site_url` are exported to the next
   jobs (empty outputs abort the run).
4. **upload** (`environment: production`) — downloads the immutable artifact
   and runs `scripts/upload-site.mjs` against `s3.<region>.scw.cloud`:
   content-hashed `_app/immutable/` assets first with
   `Cache-Control: public, max-age=31536000, immutable`, other static files
   (robots.txt, sitemap.xml, licenses) with `max-age=3600`, and HTML **last**
   with `Cache-Control: no-cache`, each with its exact MIME type. The script
   never deletes objects (no `sync --delete`).
5. **invalidate** (`environment: production`) — purges the Edge Services cache
   through the official Scaleway API
   (`POST /edge-services/v1beta1/purge-requests` with `X-Auth-Token`,
   body `{"pipeline_id": ..., "all": true}`; equivalent CLI:
   `scw edge-services purge-request create pipeline-id=... all=true`), then
   **waits for the purge to complete**: `--wait` polls
   `GET /edge-services/v1beta1/purge-requests/<id>` every 5 s up to a bounded
   10-minute timeout, failing fast on status `error` and failing the run if
   the purge is not `done` in time.
6. **smoke** — `scripts/smoke-test.mjs` fetches `site_url` and verifies a 2xx
   HTML response containing the site name and the canonical link
   `https://mistral-review.com/`. Retries are bounded with exponential
   backoff (5 s base, 30 s cap, 12 attempts, ~5 minutes total) so the first
   deploy — where the apex DNS record and the managed TLS certificate can
   take minutes to propagate — is covered before the run fails.

Only the three cloud jobs declare `environment: production` and receive the
secrets; the build job gets none. All actions are pinned to full commit SHAs,
top-level permissions are `contents: read`, and the workflow has a
`scaleway-production` concurrency group (no cancel-in-progress).

### Offline validation (CI and local)

`pnpm validate:workflows` (also a CI step) lints the workflow files without any
cloud or network: pinned SHAs, read-only top-level permissions, deploy
workflows restricted to `workflow_dispatch` + main-ref validation + concurrency,
no `secrets` context in build/validate jobs, secrets only in jobs declaring
`environment: production`, `TF_VAR_application_id` mapped from the
`SCW_APPLICATION_ID` repository variable in the `deploy-infra` job only
(a dummy UUID literal everywhere else), and the required CI
check name `Verify (format, types, build, tests)`. The CI verify job additionally
builds the root variant, simulates both uploads and the cache purge (`--dry-run`),
smoke-tests the root build on a local preview server, and validates the
OpenTofu stack fully offline: `infra/` is copied into a temp directory (so the
partial S3 backend config and any local state stay untouched) and checked with
`tofu fmt -check`, `tofu init -backend=false`, `tofu validate` and `tofu test`
(mocked provider, no cloud contact, no paid call). The fail-closed
`application_id` variable is set to the dummy UUID
`00000000-0000-0000-0000-000000000000` in CI — never a real identifier. All
offline. Pull requests never touch the cloud: the deploy workflow has no
`push`/`pull_request` trigger at all.

### SEO and canonical URLs

Each target canonicalizes to itself (`src/lib/site.ts`): the Pages build
declares `https://mistral-review.github.io/landing/`, the root build declares
`https://mistral-review.com/` — the fallback never claims the production domain
before it serves the site. Both builds emit the same Open Graph/Twitter meta,
JSON-LD `WebSite` structured data, and a prerendered `robots.txt` (with the
absolute `Sitemap:` line) and `sitemap.xml`. When both targets are live during
the migration, decide explicitly which one stays indexed; at cutover the root
build is the canonical one.

## SEO and static-site security

Both build targets emit their own canonical URL, `robots.txt` and `sitemap.xml`.
The Open Graph and X preview use `static/social-card.png` (1200 × 630), with the
project identity and public profiles centralized in `src/lib/links.ts`. The
JSON-LD links a WebSite to the independent project Organization and its verified
social profiles. The logo and preview reuse the site's existing artwork and
bundled typography.

The production HTML has a SvelteKit-generated, hash-based CSP meta tag and a
`strict-origin-when-cross-origin` referrer meta policy. Inline scripts are not
whitelisted wholesale; only same-origin scripts and the generated bootstrap
hash are permitted. These are document-level controls, **not HTTP response
headers**. The static Scaleway Object Storage / Edge Services setup has no
verified response-header configuration for CSP, HSTS, X-Frame-Options or
X-Content-Type-Options. Before adding those headers, confirm an edge/origin
feature that actually emits them. S3 custom object metadata is not a substitute.
HTTP-only protections such as HSTS and frame-ancestors cannot be implemented
with HTML meta tags. Do not change the infrastructure or add a new proxy solely
to satisfy crawler warnings without evaluating the operational trade-offs.

## Analytics (Microsoft Clarity, maintainer-enabled at build time)

The site supports audience measurement through
[Microsoft Clarity](https://learn.microsoft.com/en-us/clarity/setup-and-installation/clarity-setup),
**disabled by default** and enabled only when the maintainer sets
`PUBLIC_CLARITY_PROJECT_ID` at build time. This is landing-page analytics
only — not telemetry for the CLI or the hosted review worker.

### Configuration

Set the `PUBLIC_CLARITY_PROJECT_ID` environment variable at **build time**:

```sh
PUBLIC_CLARITY_PROJECT_ID=your-public-project-id pnpm build
# or for the root target:
PUBLIC_CLARITY_PROJECT_ID=your-public-project-id pnpm build:root
```

The project ID is a **public identifier** (it appears in the page HTML, like
every Clarity snippet). It is distinct from the private **Data Export API
token**, which must never appear in this repository or in CI logs.

When the variable is missing or empty, analytics is **disabled cleanly**: no
script is loaded, no third-party request is made, the CSP is not widened, and
the footer keeps its "collects nothing" claim. The ID is injected only for
build commands — `pnpm dev` never injects it. For `pnpm preview` of an
enabled build, the runtime loader's hostname guard prevents the vendor tag
from loading on any non-allowed host (localhost included).

### How it works

- `vite.config.ts` reads `PUBLIC_CLARITY_PROJECT_ID` and injects it as
  `__CLARITY_PROJECT_ID__` (read through `src/lib/analytics.ts`). It also
  injects `__CLARITY_ALLOWED_HOSTS__` from `PUBLIC_CLARITY_ALLOWED_HOSTS`
  (defaults to the two production domains). It widens the hash-based CSP
  **only** for the documented Clarity origins: `script-src` adds the exact
  `https://www.clarity.ms` (no wildcard); `connect-src` and `img-src` add
  `https://www.clarity.ms` and `https://*.clarity.ms` (Microsoft-documented
  wildcard covering the load-balanced letter hosts a–z). No `unsafe-eval`,
  no unrelated directive is weakened. `c.bing.com` is omitted because ad
  storage is denied.
- `src/routes/+layout.svelte` emits two same-origin classic script tags only
  when analytics is enabled: `static/clarity-consent.js` (queue stub +
  ConsentV2 default-denied) and `static/clarity-loader.js` (runtime loader).
  The vendor tag URL **never appears in the static HTML**.
- `static/clarity-loader.js` is the **runtime loader**. It reads the project
  ID and allowed hosts from `data-` attributes, checks `location.hostname`
  **before** inserting the vendor tag, and exits silently on disallowed hosts
  (localhost, preview): zero vendor requests, zero console errors. On
  allowed hosts it inserts the async vendor tag exactly once
  (`window.__clarityLoaderLoaded` guard). This prevents `pnpm preview` of
  an enabled build from loading the production tag on localhost.
- `static/clarity-consent.js` sets up the Clarity queue and calls
  `clarity('consentv2', { ad_Storage: 'denied', analytics_Storage: 'denied' })`
  — **consent defaults to denied** for both categories, per
  [Microsoft's ConsentV2 guidance](https://learn.microsoft.com/en-us/clarity/clarity-consent-api-v2).
  The confirmed model (maintainer decision, issue #13) is **cookieless
  denied mode**: on allowed production hosts, Clarity loads for every visit
  with analytics and advertising cookies denied by default. Technical data
  (IP address, browser details, page-view identifier) and usage data (pages
  viewed, clicks, scrolling, campaign link) are sent to Microsoft. This is
  disclosed in the enabled-build footer with a link to the Microsoft Privacy
  Statement.
- `src/lib/services/clarity.service.ts` centralizes every semantic event with
  typed helpers (analogous to the Boldify `clarity.service.ts` pattern).
  A runtime hostname guard (`clarityAllowedHosts`) blocks all events and
  tags on non-allowed hosts. Events fire for: install-command copy (label:
  `platform`), AI setup-prompt copy, setup/lifecycle command copy (label:
  `command`), setup-guide link clicks, source-link clicks (label:
  `cta_location`), release/download link clicks (label: `release_target`)
  and documentation link clicks (label: `doc`). **Only safe categorical
  labels are sent** — never command contents, key values, URLs with secrets,
  typed input or personal data. A copied command or clicked download is
  tracked as a copy/click, not as an installation. Analytics errors are
  isolated from copy feedback.
- UTM parameters (`utm_source`, `utm_medium`, `utm_campaign`, `utm_content`)
  are preserved as Clarity session tags on page load, so social posts can be
  correlated with aggregated visits. Values must match `^[a-z0-9_-]{1,64}$`
  (categorical slug); anything else (emails, URLs, free text) is silently
  dropped. No other query parameter is read.

### Deployment configuration

The deploy workflows read the public repository variable
`PUBLIC_CLARITY_PROJECT_ID` (Settings → Variables → Actions). It is **not a
secret**. Test builds force it empty (disabled mode); the final uploaded
build uses the variable value. When unset, production builds are
disabled-mode. `PUBLIC_CLARITY_ALLOWED_HOSTS` defaults to
`mistral-review.com,mistral-review.github.io` and is only overridden for
test builds (to include `localhost`).

### Project settings (Clarity dashboard)

When enabling Clarity in production, configure the project to:

- **Masking mode**: Clarity offers **Balanced** (the default) and **Strict**
  masking as dashboard settings. Balanced masks content Clarity identifies
  as sensitive, including numbers and email addresses; input fields are
  masked in every mode. Strict additionally masks all text and images in
  session recordings. The masking mode is a dashboard setting to choose at
  enablement time — it is not active until the maintainer selects it in the
  Clarity project settings.
- Keep **consent mode** enabled with default-denied for EEA/UK/Switzerland
  visitors.

### Tests

- `pnpm test` and `pnpm test:root` run against a build **without** the project
  ID (forced empty in `playwright.config.ts`): they verify that no Clarity
  script is emitted, the CSP stays strict, no third-party request is made,
  and the footer claims the page collects nothing.
- `pnpm test:analytics` (config: `playwright.analytics.config.ts`) builds with
  a **fixture** project ID (`fixturetestid12345`, never the production ID)
  and `localhost` in the allowed-host list. The runtime loader inserts the
  vendor tag; all Clarity endpoints are fully contained offline through
  Playwright route interception (glob `**clarity.ms**`). Tests verify:
  exactly one vendor request (counted, not just script tags), consent
  default-denied via the real queue stub, events firing once with
  categorical labels only, UTM validation (positive + negative), POSITIVE
  CSP (mocked `k.clarity.ms/collect` succeeds), NEGATIVE CSP (forbidden host
  blocked before network — route never reached), copy resilience (throwing
  vendor still shows "Copied"), and full containment (abort count >= 1).
  Runs on Chromium + WebKit, both targets. No real Clarity endpoint is
  contacted.
- `pnpm test:analytics-guard` (config: `playwright.analytics-guard.config.ts`)
  builds with the fixture ID but **default** allowed hosts (production only).
  Served on localhost, the runtime loader must refuse to insert the vendor
  tag: zero vendor requests, zero vendor loaded flag, zero events/UTM, no
  console errors. This is the blocker regression test. Runs on Chromium +
  WebKit, both targets.

Both analytics configs are **fail-closed contained by construction** — no
environment variable or manual step is involved:

- Each config starts `scripts/deny-all-proxy.mjs` itself as a second
  `webServer` entry (`reuseExistingServer: false`) on **127.0.0.1:8877** and
  always sets `use.proxy`, so all browser traffic goes through the proxy.
  An occupied port, a wrong process on the port, or a missing proxy script
  fails the run **before any browser launches** — there is no silent
  direct-network fallback.
- `scripts/containment-global-setup.ts` verifies the proxy's identity
  (name/version/port/live pid via `GET /__proxy_identity__`) and that its
  fresh per-run log exists and is empty before tests start.
- `scripts/containment-global-teardown.ts` fails the run if the log is
  missing, unreadable, or contains **any** denied request — including in
  otherwise passing suites — and never masks test failures. Teardown runs
  even when tests fail.
- The proxy denies and logs every non-loopback destination (exact
  `localhost`/`127.0.0.1`/`::1` only — lookalikes and forged `Host`
  headers are denied and logged with both the URL host and the header).
  Loopback traffic is forwarded and recorded in a separate access log.
  Evidence lives in `proxy-logs/` (gitignored): one `denied-*.log` per run,
  never truncated by a second start (EADDRINUSE exits before any file is
  touched), plus a `.teardown` marker per run.
- `node scripts/verify-containment-browser.mjs` is a standalone real-browser
  proof (Chromium + WebKit): loopback pages load through the proxy, external
  HTTP gets a proxy 403, external HTTPS fails at CONNECT, and the logs
  record exactly that.

The **real** Clarity project is validated only after the maintainer deploys an
authorized build with the production project ID.

## Testing

`pnpm test` builds the site, serves it at `http://localhost:4173/landing/` and runs
the spec on four projects: `desktop` (Desktop Chrome), `mobile` (Pixel 7),
`desktop-webkit` (Desktop Safari) and `mobile-webkit` (Pixel 7 on WebKit).
`pnpm test:root` (or `BASE_PATH=/ pnpm test`) runs the same spec against the
production root build served at `http://localhost:4173/`; the spec derives the
base path and the expected canonical URL from `BASE_PATH` exactly like the
build does. Both targets are exercised in the gated deploy workflow before any
cloud call.
Covered behaviors: first-screen content really inside the viewport, centralized
links and commands, the mandatory `--release-version` flag on `update`, demo
review links, no horizontal overflow, clipboard copy with confirmation,
manual-selection fallback when the clipboard is refused, keyboard focus
visibility, skip link, mobile menu (button, Escape, focus return), custom bot
mention, no external request and no leaked typed value, no asset error responses,
released state with release URL parameters ignored and no `noindex` robots meta, labelled focusable diff
regions, full readability without JavaScript, the two install methods of equal
visibility, and the exact AI-agent prompt (verbatim text, keyboard copy,
clipboard read-back, refused-clipboard selection fallback).

WebKit notes: Playwright WebKit follows the Safari default where plain Tab only
reaches form controls and scrollable regions, so the keyboard tests use
Option+Tab (`Alt+Tab`) there; and WebKit does not support clipboard permissions,
so the clipboard read-back is only asserted on Chromium.

## Conventions

- All site content, code comments and documentation are in English.
- No secrets, no key collection, no GitHub callback, no relay of pull request
  events: the site is fully static. The only optional third-party request is
  the Microsoft Clarity analytics tag (see "Analytics" above), disabled
  by default; without `PUBLIC_CLARITY_PROJECT_ID` at build time the site makes
  no external request at all. When enabled by the maintainer at build time,
  Clarity loads on allowed production hosts with analytics and advertising
  cookies denied by default (cookieless denied mode, maintainer-confirmed).
- GitHub Actions workflows pin every action to a full commit SHA, keep
  top-level permissions read-only, and are linted offline by
  `pnpm validate:workflows` (a CI step). Deploy workflows are
  `workflow_dispatch`-only, validate the `main` ref and a confirmation word,
  and scope secrets to the `production` GitHub environment — the build job
  never receives secrets.
- `design/` is the local reference mockup, managed by a parallel workstream:
  do not edit, format, build or stage it (excluded in `.gitignore` and
  `.prettierignore`). The asset creation sources stay in `design/source/`.
- `infra/` is the OpenTofu stack (Scaleway Object Storage + Edge Services +
  DNS), managed by a parallel workstream: do not edit, format or stage it
  (excluded in `.prettierignore`); see `infra/README.md`. The workflow contract
  with it (partial S3 backend, environment variables, outputs `site_bucket`,
  `pipeline_id`, `site_url`) is documented in the production deployment section
  above.
- The CLI is distributed for Linux, macOS and Windows via GitHub Releases and
  user-space install scripts (`released = true` in `src/lib/links.ts`); the
  distribution interface is verified in `../cli`
  (`install.sh`, `install.ps1`, `docs/distribution.md`). Go-live is coordinated
  after the releases are published: until the branches merge, the `blob/main`
  links (license, notices, setup guide) resolve at merge time. The site keeps
  the reserve that the worker deploy uses `--from-disk`, experimental in the
  Mistral CLI, with its documented fallback (verified in `../cli/docs/limits.md`).
- Facts about Mistral pricing and platform prerequisites were checked on
  30 December 2026 against the official documentation linked from the site;
  they can change.

## License

The code of this site is licensed under [Apache-2.0](LICENSE). The bundled
fonts keep their own licenses: Atkinson Hyperlegible Next and Atkinson
Hyperlegible Mono are under the SIL Open Font License 1.1 (license texts in
[`static/licenses/`](static/licenses/), copied into `build/licenses/`), and the
Bourrasque display font and the pixel art are original project assets covered
by the project license. See [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)
for the full inventory; the site footer announces the same distinction.

- Contributing: [CONTRIBUTING.md](CONTRIBUTING.md) — contributions are
  distributed under the same Apache-2.0 license.
- Security: [SECURITY.md](SECURITY.md) — report vulnerabilities privately
  through GitHub Private Vulnerability Reporting, never in public issues.
