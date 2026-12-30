# ============================================================================
# Admin IAM principal — built directly from var.application_id
# ============================================================================
#
# The official Scaleway bucket policy documentation
# (https://www.scaleway.com/en/docs/object-storage/access-control/bucket-policies/)
# states that the only supported Principal formats for Version 2023-04-17 are:
#   { "SCW": "user_id:<USER_ID>" }
#   { "SCW": "application_id:<APPLICATION_ID>" }
#   "*" (everyone / anonymous)
# The "project_id:" prefix appears only in the deprecated 2012-10-17 examples
# and is NOT a documented principal for 2023-04-17 policies.
#
# The admin principal is the Scaleway IAM application that runs OpenTofu and
# the CI file sync. Its UUID is supplied through the REQUIRED, validated
# variable var.application_id (fail-closed: empty or malformed values fail
# validation before any plan proceeds) and used directly in the documented
# "application_id:<UUID>" format. No scaleway_iam_api_key data source lookup
# is performed: the IAM application therefore needs no permission on the IAM
# API (an earlier version of this stack looked the principal up from the
# access key, which failed with "insufficient permissions" on GetApiKey).

locals {
  # The bucket policy admin principal: the IAM application identifier in the
  # documented application_id:<UUID> format. var.application_id is validated
  # as a nonempty UUID, so this string is always well-formed.
  admin_principal = "application_id:${var.application_id}"
}

# ============================================================================
# Object Storage bucket — static site origin
# ============================================================================

resource "scaleway_object_bucket" "site" {
  name       = var.site_bucket_name
  region     = var.region
  project_id = var.project_id != "" ? var.project_id : null

  tags = var.tags

  # The bucket itself stays private. Public read is granted per-object
  # via the bucket policy below (required for the S3 website endpoint
  # that Edge Services uses as origin when is_website = true).
}

resource "scaleway_object_bucket_website_configuration" "site" {
  bucket     = scaleway_object_bucket.site.name
  project_id = var.project_id != "" ? var.project_id : null

  index_document {
    suffix = var.index_document
  }

  # error_document is only set when var.error_document is non-empty.
  # The SvelteKit build (adapter-static, fallback: undefined) does not
  # generate a 404.html, so the default is to omit the error document.
  dynamic "error_document" {
    for_each = var.error_document != "" ? [var.error_document] : []
    content {
      key = error_document.value
    }
  }
}

# Bucket policy (Scaleway format 2023-04-17).
#
# IMPORTANT: with Version 2023-04-17, Scaleway Object Storage uses an
# implicit-deny model. Per the official documentation:
#   "With the 2023-04-17 version, only actions explicitly allowed by the
#    bucket policy are permitted, if the principal is also allowed by an
#    IAM policy. Deny statements are therefore useless."
# Any action not explicitly allowed by this policy is denied for ALL
# principals — including the IAM user/application running OpenTofu.
# The only exception is the Organization owner, who retains inherent
# rights to create and edit bucket policies.
#
# Supported actions (verified against the official Scaleway docs:
#   - https://www.scaleway.com/en/docs/object-storage/access-control/bucket-policies/
#   - https://www.scaleway.com/en/docs/object-storage/reference-content/s3-iam-permissions-equivalence/
# )
#
# Actions NOT valid in bucket policies (controlled by IAM alone):
#   - s3:CreateBucket          — bucket must exist before a policy attaches
#   - s3:GetBucketPolicy       — policy management is IAM-scoped, not
#   - s3:PutBucketPolicy         subject to bucket policy implicit deny
#   - s3:DeleteBucketPolicy      (otherwise no one could ever fix a policy)
#   - s3:DeleteBucket          — NOT in the documented supported bucket
#                                 actions list; bucket deletion is an
#                                 IAM-only permission (ObjectStorageBucketsDelete).
#                                 Including it causes S3 PutBucketPolicy to
#                                 fail with "400 MalformedPolicy: Policy has
#                                 invalid action".
#
# This policy has three statements:
#   1. AllowPublicReadObjects — public s3:GetObject on objects only, the
#      minimum needed for the S3 website endpoint to serve files.
#      Anonymous principals can read objects but cannot list the bucket
#      or write/delete anything.
#   2. AllowAdminPrincipalBucket — documented bucket-level S3 actions for
#      the IAM application identified by var.application_id.
#   3. AllowAdminPrincipalObjects — documented object-level S3 actions
#      (GetObject, PutObject, DeleteObject) for CI file sync.
resource "scaleway_object_bucket_policy" "site" {
  bucket     = scaleway_object_bucket.site.name
  project_id = var.project_id != "" ? var.project_id : null

  policy = jsonencode({
    Version = "2023-04-17"
    Id      = "SiteBucketPolicy"
    Statement = [
      {
        Sid       = "AllowPublicReadObjects"
        Effect    = "Allow"
        Principal = "*"
        Action    = ["s3:GetObject"]
        Resource  = ["${scaleway_object_bucket.site.name}/*"]
      },
      {
        Sid    = "AllowAdminPrincipalBucket"
        Effect = "Allow"
        Principal = {
          SCW = local.admin_principal
        }
        # Bucket-level actions from the official Scaleway supported list.
        # Covers: provider bucket read/refresh (ListBucket, GetBucketLocation,
        # GetBucketAcl, GetBucketVersioning, GetBucketTagging), provider
        # website config management (GetBucketWebsite, PutBucketWebsite,
        # DeleteBucketWebsite), provider tagging/versioning updates
        # (PutBucketTagging, PutBucketVersioning), and CI sync listing
        # (ListBucket).
        #
        # NOTE: s3:DeleteBucket is deliberately NOT included — it is not in
        # the documented supported bucket actions list and causes a
        # "MalformedPolicy: invalid action" error. Bucket deletion on
        # destroy is governed by IAM (ObjectStorageBucketsDelete), not by
        # the bucket policy.
        Action = [
          "s3:ListBucket",
          "s3:GetBucketLocation",
          "s3:GetBucketAcl",
          "s3:GetBucketWebsite",
          "s3:PutBucketWebsite",
          "s3:DeleteBucketWebsite",
          "s3:GetBucketVersioning",
          "s3:PutBucketVersioning",
          "s3:GetBucketTagging",
          "s3:PutBucketTagging",
        ]
        Resource = [scaleway_object_bucket.site.name]
      },
      {
        Sid    = "AllowAdminPrincipalObjects"
        Effect = "Allow"
        Principal = {
          SCW = local.admin_principal
        }
        # Object-level actions from the official Scaleway supported list.
        # Covers: CI file sync (PutObject, DeleteObject, GetObject) and
        # provider object reads.
        Action = [
          "s3:GetObject",
          "s3:PutObject",
          "s3:DeleteObject",
        ]
        Resource = ["${scaleway_object_bucket.site.name}/*"]
      },
    ]
  })

  lifecycle {
    # Fail closed (defense in depth on top of the var.application_id
    # validations): verify the admin principal is exactly the documented
    # application_id:<UUID> format before any apply proceeds. An empty or
    # malformed application_id would produce an invalid principal, a broken
    # bucket policy, and lock out the admin under the 2023-04-17
    # implicit-deny model.
    precondition {
      condition = can(regex(
        "^application_id:[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$",
        local.admin_principal
      ))
      error_message = "The admin principal ('${local.admin_principal}') is not in the documented 'application_id:<UUID>' format. Set TF_VAR_application_id (or application_id in terraform.tfvars) to the UUID of the Scaleway IAM application running OpenTofu. This configuration fails closed to prevent the 2023-04-17 implicit-deny model from locking out the admin."
    }
  }
}

# ============================================================================
# Edge Services plan subscription — prerequisite for any pipeline
# ============================================================================
#
# The Scaleway Edge Services API rejects pipeline creation with
# "400 a plan must be subscribed before creating a pipeline" when the
# project has no active plan subscription. This resource subscribes the
# project to the selected plan (default: "starter", the lowest-cost tier
# with no WAF requests and no paid add-ons).
#
# Provider requirement: scaleway_edge_services_plan was introduced in
# scaleway/scaleway v2.70.0. The canceled-plan identity drift bug (#4098)
# was fixed in v2.84.0.
#
# Guard against overwriting existing plans: this resource is declarative —
# if a different plan is already active on the project, applying will
# switch to var.edge_services_plan_name. To adopt an existing subscription
# instead, import it first:
#   tofu import scaleway_edge_services_plan.main <project_id>/<plan_name>
# prevent_destroy guards against accidental subscription cancellation.

resource "scaleway_edge_services_plan" "main" {
  name       = var.edge_services_plan_name
  project_id = var.project_id != "" ? var.project_id : null

  lifecycle {
    prevent_destroy = true

    precondition {
      condition     = length(trimspace(var.edge_services_plan_name)) > 0
      error_message = "edge_services_plan_name must be non-empty. The Edge Services API requires an active plan subscription before any pipeline can be created."
    }
  }
}

# ============================================================================
# Edge Services pipeline — CDN + TLS + cache in front of the bucket
# ============================================================================

resource "scaleway_edge_services_pipeline" "main" {
  name        = var.pipeline_name
  description = "Edge Services pipeline for the Mistral Review landing site (static Object Storage origin)."
  project_id  = var.project_id != "" ? var.project_id : null

  # The plan subscription must be active before the pipeline can be created.
  # Without this explicit dependency, OpenTofu may attempt to create the
  # pipeline concurrently with the plan subscription, and the Scaleway API
  # rejects it with "a plan must be subscribed before creating a pipeline".
  depends_on = [scaleway_edge_services_plan.main]
}

# --- Backend stage: S3 origin (the site bucket) ---

resource "scaleway_edge_services_backend_stage" "main" {
  pipeline_id = scaleway_edge_services_pipeline.main.id
  project_id  = var.project_id != "" ? var.project_id : null

  s3_backend_config {
    bucket_name   = scaleway_object_bucket.site.name
    bucket_region = var.region
    is_website    = true
  }
}

# --- Cache stage: CDN caching in front of the backend ---

resource "scaleway_edge_services_cache_stage" "main" {
  pipeline_id      = scaleway_edge_services_pipeline.main.id
  project_id       = var.project_id != "" ? var.project_id : null
  backend_stage_id = scaleway_edge_services_backend_stage.main.id
  fallback_ttl     = var.cache_fallback_ttl
  include_cookies  = false
}

# --- TLS stage: managed Let's Encrypt certificate ---

resource "scaleway_edge_services_tls_stage" "main" {
  pipeline_id         = scaleway_edge_services_pipeline.main.id
  project_id          = var.project_id != "" ? var.project_id : null
  cache_stage_id      = scaleway_edge_services_cache_stage.main.id
  managed_certificate = true
}

# --- DNS stage: attach the apex FQDN to the pipeline ---
#
# Only the apex domain is attached. No "www" subdomain is included because:
#   - no DNS record exists for www.mistral-review.com
#   - attaching an FQDN without a matching DNS record risks managed
#     Let's Encrypt certificate provisioning failures for that FQDN
#
# NOTE: with custom FQDNs attached, the API leaves the stage's computed
# default_fqdn EMPTY (stage type "managed"/"custom" instead of "auto" per the
# Scaleway SDK) — the apex ALIAS record in dns.tf therefore derives the
# canonical endpoint from the pipeline UUID when default_fqdn is empty.
resource "scaleway_edge_services_dns_stage" "main" {
  pipeline_id  = scaleway_edge_services_pipeline.main.id
  project_id   = var.project_id != "" ? var.project_id : null
  tls_stage_id = scaleway_edge_services_tls_stage.main.id

  fqdns = [var.domain_name]
}

# --- Head stage: activate the pipeline (without it, no traffic is served) ---

resource "scaleway_edge_services_head_stage" "main" {
  pipeline_id   = scaleway_edge_services_pipeline.main.id
  head_stage_id = scaleway_edge_services_dns_stage.main.id
}
