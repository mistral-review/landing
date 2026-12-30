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
│  apex ALIAS → pipeline default FQDN     │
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

- **Bucket**: private, website configuration enabled (`index.html`).
  Bucket policy (Scaleway format `2023-04-17`) grants public `s3:GetObject`
  on objects only (`Principal: "*"`), plus specific documented admin actions
  for the current IAM principal (looked up via `scaleway_iam_api_key` using
  the REQUIRED `access_key` variable). Fail-closed: the config refuses to
  plan if the principal cannot be resolved.
- **Pipeline chain**: DNS stage → TLS stage (managed Let's Encrypt cert) →
  Cache stage (fallback TTL 3600s) → Backend stage (S3 website origin).
  Only the apex FQDN is attached to the DNS stage — no `www` subdomain.
- **Head stage**: activates the pipeline; without it no traffic is served.
- **DNS**: the existing zone for `mistral-review.com` is looked up read-only
  via `scaleway_domain_zone` data source. Only the apex `ALIAS` record is
  managed; all other records are preserved. No zone is created.
  The ALIAS target includes a trailing dot to match the Scaleway DNS API
  behavior and avoid a perpetual diff.

## Prerequisites

- [OpenTofu](https://opentofu.org/) `>= 1.10.0` (required for `use_lockfile`
  in the S3 backend)
- A Scaleway account with:
  - The domain `mistral-review.com` already registered and its DNS zone
    active (NS: `ns0.dom.scw.cloud` / `ns1.dom.scw.cloud`).
  - A **pre-existing, private** Object Storage bucket dedicated to Terraform
    state (separate from the site bucket). See [State bootstrap](#state-bootstrap).
- IAM permissions (see [IAM scope](#iam-scope)).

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

**Required: bucket policy admin principal.** Set `TF_VAR_access_key="$SCW_ACCESS_KEY"`
(or `access_key` in `terraform.tfvars`). This is a **required** variable —
the configuration fails closed without it. The `scaleway_iam_api_key` data
source uses it to look up the current IAM principal (`user_id` or
`application_id`) for the bucket policy admin statements. See
[Bucket policy and implicit-deny lockout](#bucket-policy-and-implicit-deny-lockout-2023-04-17).

## Setup

```bash
cd landing/infra

# 1. Set the REQUIRED access_key (fail-closed — the config refuses to
#    plan without it):
export TF_VAR_access_key="$SCW_ACCESS_KEY"
#    Or add access_key = "SCW..." to terraform.tfvars (see example file).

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
# access_key is required even for offline validation (fail-closed).
# Use a dummy value — the mocked provider never makes real API calls.
export TF_VAR_access_key="SCWDummyAccessKeyForOfflineTests"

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

The Scaleway IAM application/user running OpenTofu needs the following
permission sets scoped to the target project:

| Permission set | Purpose |
|---|---|
| `ObjectStorageFullAccess` | Create/configure the site bucket, website config, bucket policy |
| `EdgeServicesFullAccess` | Create pipeline and all stages (DNS, TLS, cache, backend, head) |
| `DomainFullAccess` (or `DomainDNSFullAccess`) | Read the existing DNS zone, create/update the apex ALIAS record |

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
   `s3:PutBucketTagging`, `s3:DeleteBucket`) on the bucket resource for the
   current IAM principal.

3. **`AllowAdminPrincipalObjects`** — documented object-level actions
   (`s3:GetObject`, `s3:PutObject`, `s3:DeleteObject`) on `bucket/*` for
   the current IAM principal, needed by the CI file-sync workflow.

#### Fail-closed design

This configuration **fails closed** — it refuses to plan or apply if the
admin principal cannot be resolved:

1. **`access_key` is a REQUIRED variable** (no default) with a nonempty
   validation rule. An empty or missing value fails at plan time.
2. **The `scaleway_iam_api_key` data source is always queried** (no `count`
   conditional). If the access key is invalid, the data source read fails.
3. **A `lifecycle.precondition` on the bucket policy** verifies that the
   looked-up principal matches `^(user_id|application_id):<UUID>$`. If the
   API key is not associated with a user or application, the principal
   would be `user_id:` (empty UUID) and the precondition blocks the plan.

This ensures a real apply can never produce a bucket policy that locks out
the admin.

#### Setting the access key

```bash
# Option A: environment variable (CI recommended)
export TF_VAR_access_key="$SCW_ACCESS_KEY"

# Option B: terraform.tfvars (local development)
# access_key = "SCW..."
```

In the CI workflow (`.github/workflows/deploy-scaleway.yml`), add:
```yaml
env:
  TF_VAR_access_key: ${{ secrets.SCW_ACCESS_KEY }}
```

The variable is marked `sensitive = true` so it is redacted from plan/apply
output. It is still stored in the Terraform state (as all input variables
are) — the access key is the public identifier, not the secret key. The
`scaleway_iam_api_key` data source schema deletes `secret_key` entirely;
no secret is read, stored, or output.

#### Extra IAM permissions required

The IAM principal running OpenTofu needs the `ObjectStorageFullAccess`
permission set (or equivalent). Specifically, the following permissions
are **not** coverable by bucket policies and must come from IAM:

- **Bucket creation** (`s3:CreateBucket`) — the bucket must exist before a
  policy can attach to it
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
  record manually before applying, or import it into state.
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
| `pipeline_id` | Edge Services pipeline ID (UUID format) |
| `site_url` | Public HTTPS URL (`https://mistral-review.com`) |
| `pipeline_default_fqdn` | Default FQDN of the pipeline (ALIAS target) |
| `bucket_website_endpoint` | Direct S3 website endpoint hostname (do not share) |
| `dns_zone_id` | ID of the looked-up existing DNS zone |

## Files

| File | Purpose |
|---|---|
| `versions.tf` | OpenTofu + provider version constraints |
| `providers.tf` | Scaleway provider configuration |
| `backend.tf` | S3 remote state (partial config, `use_lockfile`) |
| `variables.tf` | Input variables (`access_key` is REQUIRED, all others have defaults) |
| `main.tf` | IAM principal lookup, bucket, bucket policy, pipeline, and all Edge Services stages |
| `dns.tf` | DNS zone data source + apex ALIAS record (with `default_fqdn` precondition) |
| `outputs.tf` | Stack outputs |
| `tests/infra.tftest.hcl` | Offline tests with mocked provider (6 test runs incl. fail-closed rejection) |
| `terraform.tfvars.example` | Example variable values |
