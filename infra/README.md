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
  on objects only (`Principal: "*"`), plus specific admin actions for the
  current IAM principal (looked up via `scaleway_iam_api_key`) when
  `access_key` is set — required to avoid implicit-deny IAM lockout.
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

**Bucket policy admin principal**: set `TF_VAR_access_key="$SCW_ACCESS_KEY"`
(or `access_key` in `terraform.tfvars`) so the `scaleway_iam_api_key` data
source can look up the current IAM principal (`user_id` or `application_id`)
for the bucket policy admin statements. Without it, the IAM principal is
locked out of all non-`GetObject` S3 actions by the 2023-04-17 implicit-deny
model. See [Bucket policy and implicit-deny lockout](#bucket-policy-and-implicit-deny-lockout-2023-04-17).

## Setup

```bash
cd landing/infra

# 1. (Optional) Copy and edit variables — all variables have defaults,
#    so this step can be skipped for the standard setup.
cp terraform.tfvars.example terraform.tfvars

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

The bucket policy in `main.tf` therefore includes:

1. **`AllowPublicReadObjects`** — `s3:GetObject` on `bucket/*` for
   `Principal: "*"`. This is the minimum needed for the S3 website endpoint
   to serve files publicly. Anonymous principals can read objects but
   **cannot** list the bucket (`s3:ListBucket` is not granted to `*`) and
   cannot write or delete anything.

2. **`AllowAdminPrincipalBucket`** + **`AllowAdminPrincipalObjects`** —
   specific S3 actions (NOT `s3:*`) for the current IAM principal, looked
   up via the `scaleway_iam_api_key` data source. Only included when
   `var.access_key` is set. Without these statements, the IAM principal
   running OpenTofu would be locked out of `ListBucket`, `PutObject`,
   `PutBucketPolicy`, `GetBucketWebsite`, etc., and only the Organization
   owner could recover access.

#### Setting the access key

The `scaleway_iam_api_key` data source requires the `access_key` (the
public identifier, **not** the secret key) to look up whether the current
credential belongs to a `user_id` or an `application_id`. The data source
schema deletes `secret_key` entirely — no secret is read, stored in state,
or output.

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

**When `access_key` is empty** (the default), the bucket policy contains
only the public-read statement. The IAM principal running OpenTofu is then
implicitly denied all S3 actions except `s3:GetObject`. The first `apply`
would succeed (creating the bucket policy requires `PutBucketPolicy` which
is allowed before the policy exists), but all subsequent applies and CI
file syncs would fail with `AccessDenied`. Only the Organization owner
could recover by editing the bucket policy manually.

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
| `variables.tf` | Input variables (all have defaults) |
| `main.tf` | Bucket, bucket policy, pipeline, and all Edge Services stages |
| `dns.tf` | DNS zone data source + apex ALIAS record |
| `outputs.tf` | Stack outputs |
| `tests/infra.tftest.hcl` | Offline tests with mocked provider (5 test runs) |
| `terraform.tfvars.example` | Example variable values |
