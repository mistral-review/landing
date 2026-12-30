# Landing Infrastructure — Scaleway Edge Services + Object Storage

OpenTofu configuration for serving the Mistral Review landing site through
Scaleway Edge Services (CDN + managed TLS) with a private Object Storage
bucket as the static site origin.

## Architecture

```
https://mistral-review.com
        │
        ▼
┌─────────────────────────────────────────┐
│  Scaleway DNS (existing zone)           │
│  apex ALIAS → <pipeline-uuid>.svc.      │
│  edge.scw.cloud (canonical endpoint)    │
└──────────────────┬──────────────────────┘
                   │
        ▼
┌─────────────────────────────────────────┐
│  Edge Services Plan Subscription        │
│  (starter tier — prerequisite for       │
│   pipeline creation)                    │
└──────────────────┬──────────────────────┘
                   │
        ▼
┌─────────────────────────────────────────┐
│  Edge Services Pipeline                 │
│  ┌──────┐  ┌─────┐  ┌───────┐  ┌─────┐ │
│  │ DNS  │─▶│ TLS │─▶│ Cache │─▶│ S3  │ │
│  │stage │  │stage│  │ stage │  │backend│ │
│  └──────┘  └─────┘  └───────┘  └──┬──┘ │
│  (head stage activates pipeline)   │    │
└────────────────────────────────────┼────┘
                                     │
                          ▼
              ┌──────────────────────┐
              │  Object Storage      │
              │  bucket (private)    │
              │  website config:     │
              │  index.html          │
              │  (no error document) │
              └──────────────────────┘
```

- **Edge Services plan**: the project is subscribed to the `starter` plan
  (lowest-cost tier, no WAF requests, no paid add-ons) via
  `scaleway_edge_services_plan`. This is a **hard prerequisite** — the
  Scaleway API rejects pipeline creation with
  `400 a plan must be subscribed before creating a pipeline` when no plan
  is active. The pipeline has an explicit `depends_on` the plan resource.
  See [Edge Services plan subscription](#edge-services-plan-subscription).
- **Bucket**: private, website configuration enabled (`index.html`).
  Bucket policy (Scaleway format `2023-04-17`) grants public `s3:GetObject`
  on objects only (`Principal: "*"`), plus specific documented admin actions
  for the IAM application identified by the REQUIRED `application_id`
  variable, used directly in the documented `application_id:<UUID>`
  principal format — no IAM API key lookup is performed. Fail-closed: the
  config refuses to plan without a valid, nonempty UUID.
- **Pipeline chain**: DNS stage → TLS stage (managed Let's Encrypt cert) →
  Cache stage (fallback TTL 3600s) → Backend stage (S3 website origin).
  Only the apex FQDN is attached to the DNS stage — no `www` subdomain.
- **Head stage**: activates the pipeline; without it no traffic is served.
- **DNS**: the existing zone for `mistral-review.com` is looked up read-only
  via `scaleway_domain_zone` data source. Only the apex `ALIAS` record is
  managed; all other records are preserved. No zone is created.
  The ALIAS target is the pipeline's canonical Edge Services endpoint
  (see [Apex ALIAS target](#apex-alias-target)) and includes a trailing dot
  to match the Scaleway DNS API behavior and avoid a perpetual diff.

## Apex ALIAS target

The apex `ALIAS` record points `mistral-review.com` at the pipeline's
**canonical Edge Services endpoint**:

```
<pipeline-uuid>.svc.edge.scw.cloud.
```

The target is computed in `dns.tf` (`local.pipeline_endpoint`) as:

1. **the API-computed DNS stage `default_fqdn` when it is non-empty** —
   preferred because it is the actual value returned by Scaleway;
2. **otherwise the standard endpoint derived from the pipeline UUID** —
   `<pipeline-uuid>.svc.edge.scw.cloud`.

The fallback is required because **with custom FQDNs attached to the DNS
stage, the API leaves `default_fqdn` empty**: per the Scaleway SDK
(`edge_services` v1beta1, `DNSStageType`), the stage type is then
`managed`/`custom` instead of `auto`. Deployment run
[52787723838](https://github.com/mistral-review/landing/actions/runs/52787723838)
failed exactly on this: all stages were created, but the previous
`default_fqdn != ""` precondition blocked the apex ALIAS record.

The derived format is verified against:

- the official Scaleway docs (source: `scaleway/docs-content`,
  `pages/edge-services/reference-content/cname-record.mdx`,
  `pages/edge-services/concepts.mdx`): *"the backend content is served
  through the standard Edge Services endpoint, e.g.
  `pipeline-id.svc.edge.scw.cloud`"*;
- `pages/edge-services/how-to/configure-custom-domain.mdx`: the original
  endpoint *"will continue to work after you add a customized domain"*;
- the provider/SDK: `default_fqdn` is a computed-only attribute
  (provider v2.96.0 schema) and `fqdns` is documented in the format
  `subdomain.example.com`;
- **public DNS checks** (2026-12-30): the docs' example endpoint
  `79778b1b-afbf-47a8-9609-f034ae28dfaf.svc.edge.scw.cloud` resolves
  publicly (CNAME → `*.cache01.edge.scw.cloud`, A/AAAA answers), while a
  random UUID under `svc.edge.scw.cloud` returns `NXDOMAIN` — the zone has
  no wildcard and the label is the pipeline **UUID**, not the pipeline name.

Guards (fail closed, on `scaleway_domain_record.apex_alias`):

- when the endpoint is derived, the pipeline ID must be a valid UUID;
- the effective target must be a valid FQDN (non-empty, at least one dot) —
  an empty target would otherwise produce `"."`, an invalid ALIAS target.

The record data keeps **exactly one trailing dot** (the Scaleway DNS API
stores absolute FQDNs with a trailing dot and the provider does not
normalize ALIAS data in its `DiffSuppressFunc`; the official docs show the
same trailing-dot form).

**Conflicting automatic records**: the official docs state that when a
custom subdomain is attached and the domain is managed with Scaleway Domains
and DNS, Scaleway auto-generates the CNAME record and asks not to modify or
delete it. Authoritative queries against `ns0`/`ns1.dom.scw.cloud` on
2026-12-30 show the `mistral-review.com` zone contains only its NS/SOA
records — no automatic record at the apex or `www` — so no conflict exists
today. Re-check before applying:

```bash
dig @ns0.dom.scw.cloud mistral-review.com ANY +tcp
```

## Prerequisites

- [OpenTofu](https://opentofu.org/) `>= 1.10.0` (required for `use_lockfile`
  in the S3 backend)
- A Scaleway account with:
  - The domain `mistral-review.com` already registered and its DNS zone
    active (NS: `ns0.dom.scw.cloud` / `ns1.dom.scw.cloud`).
  - A **pre-existing, private** Object Storage bucket dedicated to Terraform
    state (separate from the site bucket). See [State bootstrap](#state-bootstrap).
- IAM permissions (see [IAM scope](#iam-scope)).

## Edge Services plan subscription

Scaleway Edge Services requires an active plan subscription on the project
before any pipeline can be created. Without one, the API returns:

```
400 a plan must be subscribed before creating a pipeline
```

This stack manages the subscription natively via the
`scaleway_edge_services_plan` resource (introduced in provider v2.70.0):

```hcl
resource "scaleway_edge_services_plan" "main" {
  name       = var.edge_services_plan_name  # default: "starter"
  project_id = var.project_id != "" ? var.project_id : null

  lifecycle {
    prevent_destroy = true
  }
}
```

The pipeline resource declares an explicit `depends_on` the plan, so
OpenTofu always creates the subscription before attempting pipeline
creation.

### Cost scope

The default plan is **`starter`** — the lowest-cost Edge Services tier:

| Plan | Pipelines | Egress cache data | WAF requests | Add-ons |
|---|---|---|---|---|
| `starter` (default) | fixed quota | fixed quota | **none included** | none |
| `professional` | higher quota | higher quota | included | optional |
| `advanced` | custom | custom | custom | optional |

The starter tier includes **no WAF requests** and this configuration
**does not purchase any add-ons** (no extra pipelines, no extra cache data,
no WAF request packs). Billing is pro-rata monthly. See the
[official pricing page](https://www.scaleway.com/en/docs/edge-services/reference-content/pricing/)
for current rates and quotas.

To use a different plan, set `edge_services_plan_name` in
`terraform.tfvars` or via `TF_VAR_edge_services_plan_name`.

### Guard against overwriting existing plans

The plan resource is **declarative**: if a *different* plan is already
active on the project (e.g. subscribed manually via the console), applying
this configuration will **switch** the project to
`var.edge_services_plan_name`. To adopt an existing subscription instead of
changing it, import it into state first:

```bash
tofu import scaleway_edge_services_plan.main <project_id>/<plan_name>
# e.g. tofu import scaleway_edge_services_plan.main 11111111-1111-1111-1111-111111111111/starter
```

Additional guards:

- **`prevent_destroy = true`** — the plan resource cannot be destroyed
  (which would cancel the subscription) without explicitly removing the
  lifecycle rule first.
- **Non-empty validation** — `edge_services_plan_name` must be a non-empty
  string; an empty value fails at plan time with a clear error.
- **Known issue (#4098)**: plans with zero pipelines can be auto-canceled
  by Scaleway after a period of inactivity, causing identity drift. Fixed
  in provider v2.84.0 — the version constraint (`>= 2.70.0`) and lockfile
  (v2.96.0) both satisfy this.

## Credentials

Export the following environment variables before running any command:

```bash
export SCW_ACCESS_KEY="<your-access-key>"
export SCW_SECRET_KEY="<your-secret-key>"
export SCW_DEFAULT_PROJECT_ID="<your-project-id>"
# Optional, depending on your IAM setup:
export SCW_DEFAULT_ORGANIZATION_ID="<your-organization-id>"

# For the S3 backend (remote state), the AWS-style variables must also be set:
export AWS_ACCESS_KEY_ID="$SCW_ACCESS_KEY"
export AWS_SECRET_ACCESS_KEY="$SCW_SECRET_KEY"
```

Never commit credentials. `terraform.tfvars` is git-ignored.

**Required: bucket policy admin principal.** Set
`TF_VAR_application_id="<your-iam-application-uuid>"` (or `application_id`
in `terraform.tfvars`). This is a **required** variable — the configuration
fails closed without a valid, nonempty UUID. The UUID is the identifier of
the Scaleway IAM application that runs OpenTofu and the CI file sync; it is
used directly as the `application_id:<UUID>` admin principal of the bucket
policy statements, with **no IAM API key lookup** (the IAM application
therefore needs no permission on the IAM API). The application ID is a
public identifier, not a secret — but never commit the real value. See
[Bucket policy and implicit-deny lockout](#bucket-policy-and-implicit-deny-lockout-2023-04-17).

## Setup

```bash
cd landing/infra

# 1. Set the REQUIRED application_id (fail-closed — the config refuses to
#    plan without a valid UUID):
export TF_VAR_application_id="<your-iam-application-uuid>"
#    Or add application_id = "<uuid>" to terraform.tfvars (see example file).

# 2. Initialise with the remote state backend.
#    The state bucket name is supplied here (partial backend config):
tofu init -backend-config=bucket=your-preexisting-private-state-bucket

# 3. Validate and plan
tofu fmt -check
tofu validate
tofu plan

# 4. Apply (creates bucket, pipeline, stages, and the apex ALIAS record)
tofu apply
```

### Offline validation (no cloud access needed)

```bash
# application_id is required even for offline validation (fail-closed).
# Use a dummy UUID — the mocked provider never makes real API calls.
export TF_VAR_application_id="00000000-0000-0000-0000-000000000000"

tofu init -backend=false
tofu fmt -check
tofu validate
tofu test
```

## State bootstrap

The S3 backend uses **partial configuration**: the bucket name is not in the
code. It must be supplied at `init` time via `-backend-config=bucket=...`.

**One-time secure bootstrap** (performed manually, outside OpenTofu):

1. Create a dedicated, **private** Object Storage bucket for state, e.g.
   `mistral-review-tfstate`, in `fr-par`. Do NOT enable versioning publicly
   and do NOT set any public ACL.
2. Apply a bucket policy that restricts access to the IAM principal used by
   OpenTofu only (no `Principal: "*"`).
3. Enable the `use_lockfile` flag (already set in `backend.tf`). Scaleway
   Object Storage supports S3 conditional writes (`If-None-Match`), providing
   native state locking — no separate lock table needed. Requires OpenTofu
   >= 1.10.
4. Run `tofu init -backend-config=bucket=mistral-review-tfstate`.

**Locking / concurrency**: `use_lockfile = true` in `backend.tf` uses S3
conditional writes for state locking. Only one `tofu apply` can run at a
time against the same state.

## IAM scope

The Scaleway IAM application running OpenTofu needs the following
permission sets scoped to the target project:

| Permission set | Purpose |
|---|---|
| `ObjectStorageFullAccess` | Create/configure the site bucket, website config, bucket policy |
| `EdgeServicesFullAccess` | Subscribe the project to an Edge Services plan; create pipeline and all stages (DNS, TLS, cache, backend, head) |
| `DomainFullAccess` (or `DomainDNSFullAccess`) | Read the existing DNS zone, create/update the apex ALIAS record |

No permission on the Scaleway IAM API is required: the admin principal is
built directly from the supplied `application_id` variable, and no
`scaleway_iam_api_key` data source lookup is performed. (An earlier version
of this stack looked the principal up from the access key, which required
an IAM API read permission and failed with "insufficient permissions" on
`GetApiKey`.)

For the **state bucket only**, a separate restrictive policy is recommended:
read/write on the state bucket prefix only, no access to other buckets.

### Bucket policy and implicit-deny lockout (2023-04-17)

Scaleway Object Storage bucket policies with `Version: "2023-04-17"` use an
**implicit-deny** model. Per the [official documentation](https://www.scaleway.com/en/docs/object-storage/access-control/bucket-policies/):

> "With the 2023-04-17 version, only actions explicitly allowed by the
> bucket policy are permitted, if the principal is also allowed by an IAM
> policy. Deny statements are therefore useless."

Any action not explicitly allowed by the bucket policy is denied for **all**
principals — including the IAM user/application running OpenTofu — even if
that principal has broad IAM permission sets. The only exception is the
Organization owner, who retains inherent rights to create and edit bucket
policies.

**Supported Principal formats** (per the same official doc):

| Format | Meaning |
|---|---|
| `{ "SCW": "user_id:<USER_ID>" }` | A specific IAM user |
| `{ "SCW": "application_id:<APPLICATION_ID>" }` | A specific IAM application |
| `{ "SCW": ["user_id:...", "application_id:..."] }` | Multiple principals |
| `"*"` | Everyone (anonymous + authenticated) |

> **Note:** `project_id:<PROJECT_ID>` is **not** a documented Principal
> format for 2023-04-17 policies. It appears only in the deprecated
> 2012-10-17 examples in the provider documentation.

**Supported S3 actions** (verified against the official docs:
[bucket policies](https://www.scaleway.com/en/docs/object-storage/access-control/bucket-policies/)
and [S3-IAM permissions equivalence](https://www.scaleway.com/en/docs/object-storage/reference-content/s3-iam-permissions-equivalence/)):

The bucket policy uses only actions from the documented supported list.
The following actions are **NOT valid in bucket policies** and are
controlled by IAM alone:

| Action | Reason |
|---|---|
| `s3:CreateBucket` | Bucket must exist before a policy can attach |
| `s3:GetBucketPolicy` | Policy management is IAM-scoped, not subject to bucket policy implicit deny |
| `s3:PutBucketPolicy` | Same — otherwise no one could ever fix a broken policy |
| `s3:DeleteBucketPolicy` | Same |
| `s3:DeleteBucket` | **Not in the documented supported bucket actions list.** Bucket deletion is an IAM-only permission (`ObjectStorageBucketsDelete`). Including it causes `400 MalformedPolicy: Policy has invalid action` on `PutBucketPolicy`. |

The bucket policy in `main.tf` therefore includes three statements:

1. **`AllowPublicReadObjects`** — `s3:GetObject` on `bucket/*` for
   `Principal: "*"`. This is the minimum needed for the S3 website endpoint
   to serve files publicly. Anonymous principals can read objects but
   **cannot** list the bucket (`s3:ListBucket` is not granted to `*`) and
   cannot write or delete anything.

2. **`AllowAdminPrincipalBucket`** — documented bucket-level actions
   (`s3:ListBucket`, `s3:GetBucketLocation`, `s3:GetBucketAcl`,
   `s3:GetBucketWebsite`, `s3:PutBucketWebsite`, `s3:DeleteBucketWebsite`,
   `s3:GetBucketVersioning`, `s3:PutBucketVersioning`, `s3:GetBucketTagging`,
   `s3:PutBucketTagging`) on the bucket resource for the
   IAM application identified by `var.application_id`, as
   `{ "SCW": "application_id:<UUID>" }`.

3. **`AllowAdminPrincipalObjects`** — documented object-level actions
   (`s3:GetObject`, `s3:PutObject`, `s3:DeleteObject`) on `bucket/*` for
   the same IAM application principal, needed by the CI file-sync workflow.

#### Fail-closed design

This configuration **fails closed** — it refuses to plan or apply without a
valid admin principal:

1. **`application_id` is a REQUIRED variable** (fail-closed): its default is
   an empty string, which always fails the nonempty validation, so no plan
   can succeed without an explicit value.
2. **A UUID format validation** rejects any malformed value (the principal
   must be exactly `application_id:<UUID>`).
3. **A `lifecycle.precondition` on the bucket policy** (defense in depth)
   verifies that the built admin principal matches
   `^application_id:<UUID>$` before any apply proceeds.

This ensures a real apply can never produce a bucket policy that locks out
the admin.

#### Setting the application ID

```bash
# Option A: environment variable (CI recommended)
export TF_VAR_application_id="<your-iam-application-uuid>"

# Option B: terraform.tfvars (local development)
# application_id = "<your-iam-application-uuid>"
```

In the CI workflow (`.github/workflows/deploy-scaleway.yml`), the
`deploy-infra` job maps it from the `SCW_APPLICATION_ID` repository
variable (a public identifier, not a secret):
```yaml
env:
  TF_VAR_application_id: ${{ vars.SCW_APPLICATION_ID }}
```

The application ID is embedded in the bucket policy, which is readable
through the Scaleway API — it is a public identifier, not a credential.
The `SCW_ACCESS_KEY`/`SCW_SECRET_KEY` secrets are used only to authenticate
the Scaleway provider and the S3 state backend; they are never read,
stored, or output by the bucket policy configuration, and no IAM API key
lookup is performed.

#### Extra IAM permissions required

The IAM principal running OpenTofu needs the `ObjectStorageFullAccess`
permission set (or equivalent). Specifically, the following permissions
are **not** coverable by bucket policies and must come from IAM:

- **Bucket creation** (`s3:CreateBucket`) — the bucket must exist before a
  policy can attach to it
- **Bucket deletion** (`s3:DeleteBucket`) — not in the supported bucket
  policy actions list; governed by IAM `ObjectStorageBucketsDelete` alone
- **Bucket policy management** (`s3:GetBucketPolicy`, `s3:PutBucketPolicy`,
  `s3:DeleteBucketPolicy`) — these are IAM-scoped and not subject to the
  bucket policy's implicit deny

All other S3 operations on the existing bucket are governed by the bucket
policy statements described above.

## Cutover constraints

- **DNS propagation**: after `tofu apply` creates the apex ALIAS record, DNS
  resolvers may cache the old record for up to the previous TTL. Lower the
  TTL on existing apex records **before** cutover if a fast rollback is needed.
- **TLS certificate provisioning**: the managed Let's Encrypt certificate is
  issued after the DNS stage is active and the domain resolves to the
  pipeline. HTTPS may be unavailable for a few minutes after apply.
- **Origin exposure**: the S3 website endpoint (`bucket_website_endpoint`
  output) is directly accessible. Do not share it publicly; all traffic
  should go through Edge Services. The bucket policy prevents listing and
  writing by anonymous principals but objects are world-readable (required
  for static hosting).
- **No zone creation**: this configuration assumes the DNS zone already
  exists. If `data.scaleway_domain_zone.existing` fails, verify the domain
  and subdomain values in `terraform.tfvars`.
- **Existing apex record**: if an ALIAS or CNAME record already exists at the
  apex, `tofu apply` will attempt to add a second record. Scaleway DNS
  requires ALIAS/CNAME records to be unique per name — remove the existing
  record manually before applying, or import it into state. This includes
  **automatic records**: when a custom FQDN is attached and the domain is
  managed with Scaleway Domains and DNS, Scaleway can auto-generate the
  record (see [Apex ALIAS target](#apex-alias-target)) — check the zone
  with `dig @ns0.dom.scw.cloud mistral-review.com ANY +tcp` before applying.
- **Site files**: this configuration does NOT upload site files. The CI/CD
  workflow (`.github/workflows/deploy-scaleway.yml`) is responsible for
  syncing the `build/` output to the bucket.
- **Error document**: the SvelteKit build (`adapter-static` with
  `fallback: undefined` and `strict: true`) does **not** generate a
  `404.html`. The `error_document` variable defaults to empty (no custom
  error page; Scaleway returns its default XML error). To serve a custom
  404 page, add a prerendered `/404.html` route to the SvelteKit app and
  set `error_document = "404.html"`.

## Outputs

| Output | Description |
|---|---|
| `site_bucket` | Name of the site bucket |
| `edge_services_plan_name` | Name of the Edge Services plan the project is subscribed to |
| `pipeline_id` | Edge Services pipeline ID (UUID format) |
| `site_url` | Public HTTPS URL (`https://mistral-review.com`) |
| `pipeline_default_fqdn` | Raw API-computed default FQDN of the DNS stage (empty with custom FQDNs) |
| `pipeline_endpoint` | Canonical endpoint used as the apex ALIAS target (no trailing dot) |
| `apex_alias_target` | Exact apex ALIAS record data (with one trailing dot) |
| `bucket_website_endpoint` | Direct S3 website endpoint hostname (do not share) |
| `dns_zone_id` | ID of the looked-up existing DNS zone |

## Files

| File | Purpose |
|---|---|
| `versions.tf` | OpenTofu + provider version constraints (`>= 2.70.0` for `scaleway_edge_services_plan`) |
| `providers.tf` | Scaleway provider configuration |
| `backend.tf` | S3 remote state (partial config, `use_lockfile`) |
| `variables.tf` | Input variables (`application_id` is REQUIRED/fail-closed, all others have defaults) |
| `main.tf` | Admin principal (from `var.application_id`), bucket, bucket policy, Edge Services plan subscription, pipeline, and all Edge Services stages |
| `dns.tf` | DNS zone data source + apex ALIAS record (canonical endpoint derivation with UUID/target guards) |
| `outputs.tf` | Stack outputs |
| `tests/infra.tftest.hcl` | Offline tests with mocked provider (incl. missing/malformed `application_id` rejection, exact policy principal, `s3:DeleteBucket` absence regression guard, Edge Services plan validation, empty `default_fqdn` endpoint derivation, invalid pipeline ID / malformed target rejection) |
| `terraform.tfvars.example` | Example variable values |
