# Offline tests using OpenTofu's mock_provider feature.
# Run with: tofu test
# These tests validate the configuration syntax, variable defaults,
# resource wiring, and output definitions without making any API calls.

mock_provider "scaleway" {
  mock_data "scaleway_domain_zone" {
    defaults = {
      id         = "mistral-review.com"
      ns         = ["ns0.dom.scw.cloud", "ns1.dom.scw.cloud"]
      ns_default = ["ns0.dom.scw.cloud", "ns1.dom.scw.cloud"]
      ns_master  = ["ns0.dom.scw.cloud"]
      status     = "active"
      message    = ""
      updated_at = "2026-01-01T00:00:00Z"
    }
  }

  mock_resource "scaleway_object_bucket" {
    defaults = {
      id         = "fr-par/mistral-review-landing"
      project_id = "11111111-1111-1111-1111-111111111111"
    }
  }

  mock_resource "scaleway_object_bucket_website_configuration" {
    defaults = {
      id               = "fr-par/mistral-review-landing"
      website_domain   = "s3-website.fr-par.scw.cloud"
      website_endpoint = "mistral-review-landing.s3-website.fr-par.scw.cloud"
    }
  }

  mock_resource "scaleway_edge_services_plan" {
    defaults = {
      id = "11111111-1111-1111-1111-111111111111/starter"
    }
  }

  mock_resource "scaleway_edge_services_pipeline" {
    defaults = {
      id         = "11111111-1111-1111-1111-111111111111"
      status     = "active"
      created_at = "2026-01-01T00:00:00Z"
      updated_at = "2026-01-01T00:00:00Z"
    }
  }

  mock_resource "scaleway_edge_services_backend_stage" {
    defaults = {
      id         = "22222222-2222-2222-2222-222222222222"
      created_at = "2026-01-01T00:00:00Z"
      updated_at = "2026-01-01T00:00:00Z"
    }
  }

  mock_resource "scaleway_edge_services_cache_stage" {
    defaults = {
      id         = "33333333-3333-3333-3333-333333333333"
      created_at = "2026-01-01T00:00:00Z"
      updated_at = "2026-01-01T00:00:00Z"
    }
  }

  mock_resource "scaleway_edge_services_tls_stage" {
    defaults = {
      id                     = "44444444-4444-4444-4444-444444444444"
      certificate_expires_at = "2027-01-01T00:00:00Z"
      created_at             = "2026-01-01T00:00:00Z"
      updated_at             = "2026-01-01T00:00:00Z"
    }
  }

  mock_resource "scaleway_edge_services_dns_stage" {
    defaults = {
      id           = "55555555-5555-5555-5555-555555555555"
      type         = "dns"
      default_fqdn = "11111111-1111-1111-1111-111111111111.svc.edge.scw.cloud"
      created_at   = "2026-01-01T00:00:00Z"
      updated_at   = "2026-01-01T00:00:00Z"
    }
  }

  mock_resource "scaleway_edge_services_head_stage" {
    defaults = {}
  }

  mock_resource "scaleway_domain_record" {
    defaults = {
      id = "mistral-review.com/66666666-6666-6666-6666-666666666666"
    }
  }
}

# application_id is REQUIRED (fail-closed): its default is an empty string
# that always fails validation, so every test run that plans must supply a
# dummy UUID explicitly. Each run sets its own value so the tests are
# deterministic in every environment, including CI where TF_VAR_application_id
# is set to a dummy UUID (run-level variables override environment variables).

# ---------------------------------------------------------------------------
# Test 0a: a missing application_id fails closed. An unset value resolves to
# "" in practice — an unconfigured SCW_APPLICATION_ID repository variable
# maps to an empty TF_VAR_application_id env var in Actions, and an unset
# TF_VAR locally falls back to the empty default — so the test sets ""
# explicitly (overriding any ambient env var) and expects the nonempty
# validation to reject it.
# ---------------------------------------------------------------------------

run "reject_missing_application_id" {
  command = plan

  variables {
    application_id = ""
  }

  expect_failures = [var.application_id]
}

# ---------------------------------------------------------------------------
# Test 0b: a malformed application_id (not a UUID) fails closed.
# ---------------------------------------------------------------------------

run "reject_malformed_application_id" {
  command = plan

  variables {
    application_id = "not-a-uuid"
  }

  expect_failures = [var.application_id]
}

# ---------------------------------------------------------------------------
# Test 1: all variables have valid defaults and the plan succeeds.
# application_id is supplied as a dummy UUID (never a real identifier).
# ---------------------------------------------------------------------------

run "validate_full_plan" {
  command = plan

  variables {
    application_id = "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa"
  }

  assert {
    condition     = scaleway_object_bucket.site.name == "mistral-review-landing"
    error_message = "Site bucket name should default to mistral-review-landing."
  }

  assert {
    condition     = scaleway_object_bucket.site.region == "fr-par"
    error_message = "Site bucket should be in fr-par region."
  }

  assert {
    condition     = scaleway_edge_services_pipeline.main.name == "mistral-review-landing"
    error_message = "Pipeline name should match the default variable value."
  }

  assert {
    condition     = scaleway_edge_services_backend_stage.main.s3_backend_config[0].bucket_name == scaleway_object_bucket.site.name
    error_message = "Backend stage must reference the site bucket."
  }

  assert {
    condition     = scaleway_edge_services_backend_stage.main.s3_backend_config[0].is_website == true
    error_message = "Backend stage must use the bucket website endpoint."
  }

  assert {
    condition     = scaleway_edge_services_cache_stage.main.backend_stage_id == scaleway_edge_services_backend_stage.main.id
    error_message = "Cache stage must point to the backend stage."
  }

  assert {
    condition     = scaleway_edge_services_cache_stage.main.fallback_ttl == 3600
    error_message = "Cache fallback TTL should default to 3600 seconds."
  }

  assert {
    condition     = scaleway_edge_services_tls_stage.main.cache_stage_id == scaleway_edge_services_cache_stage.main.id
    error_message = "TLS stage must point to the cache stage."
  }

  assert {
    condition     = scaleway_edge_services_tls_stage.main.managed_certificate == true
    error_message = "TLS stage must use a managed certificate."
  }

  assert {
    condition     = scaleway_edge_services_dns_stage.main.tls_stage_id == scaleway_edge_services_tls_stage.main.id
    error_message = "DNS stage must point to the TLS stage."
  }

  # Only the apex FQDN is attached — no unrequested www subdomain.
  assert {
    condition     = length(scaleway_edge_services_dns_stage.main.fqdns) == 1
    error_message = "DNS stage should list only the apex FQDN (no www)."
  }

  assert {
    condition     = scaleway_edge_services_dns_stage.main.fqdns[0] == "mistral-review.com"
    error_message = "DNS stage FQDN should be the apex domain."
  }

  assert {
    condition     = scaleway_edge_services_head_stage.main.head_stage_id == scaleway_edge_services_dns_stage.main.id
    error_message = "Head stage must point to the DNS stage to activate the pipeline."
  }

  assert {
    condition     = scaleway_domain_record.apex_alias.type == "ALIAS"
    error_message = "Apex record must be of type ALIAS."
  }

  assert {
    condition     = scaleway_domain_record.apex_alias.name == ""
    error_message = "Apex record must have an empty name (root record)."
  }

  # ALIAS data must have exactly one trailing dot to match the Scaleway
  # DNS API behavior and avoid a perpetual diff (the provider does not
  # normalize ALIAS data in DiffSuppressFunc). With a non-empty mocked
  # default_fqdn, the API-computed value is used as-is (canonical endpoint
  # format: <pipeline-uuid>.svc.edge.scw.cloud).
  assert {
    condition     = scaleway_domain_record.apex_alias.data == "11111111-1111-1111-1111-111111111111.svc.edge.scw.cloud."
    error_message = "ALIAS data must be the canonical endpoint <pipeline-uuid>.svc.edge.scw.cloud. with exactly one trailing dot."
  }

  assert {
    condition     = scaleway_object_bucket_website_configuration.site.index_document[0].suffix == "index.html"
    error_message = "Index document should default to index.html."
  }

  # error_document defaults to empty (SvelteKit build has no 404.html),
  # so the dynamic block should produce zero error_document blocks.
  assert {
    condition     = length(scaleway_object_bucket_website_configuration.site.error_document) == 0
    error_message = "Error document should be omitted by default (no 404.html in SvelteKit build)."
  }

  # Edge Services plan subscription — prerequisite for pipeline creation.
  assert {
    condition     = scaleway_edge_services_plan.main.name == "starter"
    error_message = "Edge Services plan should default to the lowest-cost 'starter' tier."
  }
}

# ---------------------------------------------------------------------------
# Test 1b: Edge Services plan — reject empty plan name (fail-closed).
# ---------------------------------------------------------------------------

run "reject_empty_edge_services_plan_name" {
  command = plan

  variables {
    application_id          = "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa"
    edge_services_plan_name = ""
  }

  expect_failures = [var.edge_services_plan_name]
}

# ---------------------------------------------------------------------------
# Test 1b-2: Edge Services plan — reject invalid plan name (fail-closed).
# The provider only accepts "starter", "professional", "advanced".
# ---------------------------------------------------------------------------

run "reject_invalid_edge_services_plan_name" {
  command = plan

  variables {
    application_id          = "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa"
    edge_services_plan_name = "enterprise"
  }

  expect_failures = [var.edge_services_plan_name]
}

# ---------------------------------------------------------------------------
# Test 1c: Edge Services plan — custom plan name propagates.
# ---------------------------------------------------------------------------

run "custom_edge_services_plan_name" {
  command = plan

  variables {
    application_id          = "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa"
    edge_services_plan_name = "professional"
  }

  assert {
    condition     = scaleway_edge_services_plan.main.name == "professional"
    error_message = "Edge Services plan name should reflect the custom variable value."
  }
}

# ---------------------------------------------------------------------------
# Test 2: bucket policy always has 3 statements (fail-closed: application_id
# is required, so admin statements are always present). Principal is exactly
# application_id:<UUID> built from var.application_id (NOT project_id:, NOT
# a looked-up user_id:), actions are specific (NOT s3:*), and all actions
# are from the official Scaleway supported list.
# ---------------------------------------------------------------------------

run "verify_bucket_policy" {
  command = plan

  variables {
    application_id = "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa"
  }

  assert {
    condition     = length(jsondecode(scaleway_object_bucket_policy.site.policy).Statement) == 3
    error_message = "Bucket policy must have exactly 3 statements (public read + admin bucket + admin objects)."
  }

  assert {
    condition     = jsondecode(scaleway_object_bucket_policy.site.policy).Version == "2023-04-17"
    error_message = "Bucket policy must use Version 2023-04-17."
  }

  # Statement 0: public read (anonymous)
  assert {
    condition     = jsondecode(scaleway_object_bucket_policy.site.policy).Statement[0].Principal == "*"
    error_message = "Statement 0 must be the public read statement (Principal: *)."
  }

  assert {
    condition     = jsondecode(scaleway_object_bucket_policy.site.policy).Statement[0].Action == ["s3:GetObject"]
    error_message = "Public read statement must only allow s3:GetObject."
  }

  assert {
    condition     = jsondecode(scaleway_object_bucket_policy.site.policy).Statement[0].Resource == ["mistral-review-landing/*"]
    error_message = "Public read must apply to objects only (bucket/*), not the bucket itself."
  }

  # Statement 1: admin bucket-level actions — exact principal built from
  # var.application_id in the documented application_id:<UUID> format.
  assert {
    condition     = jsondecode(scaleway_object_bucket_policy.site.policy).Statement[1].Principal.SCW == "application_id:aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa"
    error_message = "Admin principal must be exactly application_id:<var.application_id> (the validated IAM application UUID), NOT project_id: and NOT a looked-up user_id:."
  }

  assert {
    condition     = jsondecode(scaleway_object_bucket_policy.site.policy).Statement[1].Resource == ["mistral-review-landing"]
    error_message = "Admin bucket statement must target the bucket itself."
  }

  # Verify no broad s3:* action is used
  assert {
    condition     = !contains(jsondecode(scaleway_object_bucket_policy.site.policy).Statement[1].Action, "s3:*")
    error_message = "Admin bucket statement must NOT use broad s3:* action."
  }

  # Verify no invalid actions (not in Scaleway's documented supported list)
  assert {
    condition     = !contains(jsondecode(scaleway_object_bucket_policy.site.policy).Statement[1].Action, "s3:CreateBucket")
    error_message = "s3:CreateBucket is NOT a valid bucket policy action (IAM-only). Must not appear in the policy."
  }

  assert {
    condition     = !contains(jsondecode(scaleway_object_bucket_policy.site.policy).Statement[1].Action, "s3:GetBucketPolicy")
    error_message = "s3:GetBucketPolicy is NOT a valid bucket policy action (IAM-only). Must not appear in the policy."
  }

  assert {
    condition     = !contains(jsondecode(scaleway_object_bucket_policy.site.policy).Statement[1].Action, "s3:PutBucketPolicy")
    error_message = "s3:PutBucketPolicy is NOT a valid bucket policy action (IAM-only). Must not appear in the policy."
  }

  # Verify required documented actions are present
  assert {
    condition     = contains(jsondecode(scaleway_object_bucket_policy.site.policy).Statement[1].Action, "s3:ListBucket")
    error_message = "Admin bucket statement must include s3:ListBucket for provider/CI operations."
  }

  assert {
    condition     = contains(jsondecode(scaleway_object_bucket_policy.site.policy).Statement[1].Action, "s3:GetBucketWebsite")
    error_message = "Admin bucket statement must include s3:GetBucketWebsite for provider website config reads."
  }

  assert {
    condition     = contains(jsondecode(scaleway_object_bucket_policy.site.policy).Statement[1].Action, "s3:PutBucketWebsite")
    error_message = "Admin bucket statement must include s3:PutBucketWebsite for provider website config writes."
  }

  # s3:DeleteBucket is NOT in the Scaleway documented supported bucket
  # actions list. Including it causes "400 MalformedPolicy: Policy has
  # invalid action" on PutBucketPolicy. Bucket deletion is IAM-only.
  assert {
    condition     = !contains(jsondecode(scaleway_object_bucket_policy.site.policy).Statement[1].Action, "s3:DeleteBucket")
    error_message = "s3:DeleteBucket is NOT a valid bucket policy action (IAM-only, not in the documented supported list). Must not appear in the policy — it causes MalformedPolicy."
  }

  # Verify every action in the admin bucket statement is in the documented
  # supported bucket actions list (regression guard against invalid actions).
  assert {
    condition = alltrue([
      for action in jsondecode(scaleway_object_bucket_policy.site.policy).Statement[1].Action :
      contains([
        "s3:DeleteBucketWebsite",
        "s3:GetBucketAcl",
        "s3:GetBucketCORS",
        "s3:GetBucketLocation",
        "s3:GetBucketObjectLockConfiguration",
        "s3:GetBucketTagging",
        "s3:GetBucketVersioning",
        "s3:GetBucketWebsite",
        "s3:GetEncryptionConfiguration",
        "s3:GetLifecycleConfiguration",
        "s3:ListBucket",
        "s3:ListBucketMultipartUploads",
        "s3:ListBucketVersions",
        "s3:PutBucketAcl",
        "s3:PutBucketCORS",
        "s3:PutBucketObjectLockConfiguration",
        "s3:PutBucketTagging",
        "s3:PutBucketVersioning",
        "s3:PutBucketWebsite",
        "s3:PutEncryptionConfiguration",
        "s3:PutLifecycleConfiguration",
      ], action)
    ])
    error_message = "Every action in the admin bucket statement must be in the Scaleway documented supported bucket actions list."
  }

  # Verify every action in the admin objects statement is in the documented
  # supported object actions list.
  assert {
    condition = alltrue([
      for action in jsondecode(scaleway_object_bucket_policy.site.policy).Statement[2].Action :
      contains([
        "s3:AbortMultipartUpload",
        "s3:DeleteObject",
        "s3:DeleteObjectTagging",
        "s3:DeleteObjectVersion",
        "s3:DeleteObjectVersionTagging",
        "s3:GetObject",
        "s3:GetObjectAcl",
        "s3:GetObjectLegalHold",
        "s3:GetObjectRetention",
        "s3:GetObjectTagging",
        "s3:GetObjectVersion",
        "s3:GetObjectVersionTagging",
        "s3:ListMultipartUploadParts",
        "s3:PutObject",
        "s3:PutObjectAcl",
        "s3:PutObjectLegalHold",
        "s3:PutObjectRetention",
        "s3:PutObjectTagging",
        "s3:PutObjectVersionTagging",
        "s3:RestoreObject",
      ], action)
    ])
    error_message = "Every action in the admin objects statement must be in the Scaleway documented supported object actions list."
  }

  # Statement 2: admin object-level actions — same exact principal.
  assert {
    condition     = jsondecode(scaleway_object_bucket_policy.site.policy).Statement[2].Principal.SCW == "application_id:aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa"
    error_message = "Admin objects statement must use the same exact application_id:<UUID> principal as the bucket statement."
  }

  assert {
    condition     = jsondecode(scaleway_object_bucket_policy.site.policy).Statement[2].Resource == ["mistral-review-landing/*"]
    error_message = "Admin objects statement must target bucket objects (bucket/*)."
  }

  assert {
    condition     = !contains(jsondecode(scaleway_object_bucket_policy.site.policy).Statement[2].Action, "s3:*")
    error_message = "Admin objects statement must NOT use broad s3:* action."
  }

  assert {
    condition     = contains(jsondecode(scaleway_object_bucket_policy.site.policy).Statement[2].Action, "s3:PutObject")
    error_message = "Admin objects statement must include s3:PutObject for CI file sync."
  }

  assert {
    condition     = contains(jsondecode(scaleway_object_bucket_policy.site.policy).Statement[2].Action, "s3:DeleteObject")
    error_message = "Admin objects statement must include s3:DeleteObject for CI cleanup."
  }

  assert {
    condition     = contains(jsondecode(scaleway_object_bucket_policy.site.policy).Statement[2].Action, "s3:GetObject")
    error_message = "Admin objects statement must include s3:GetObject for provider object reads."
  }
}

# ---------------------------------------------------------------------------
# Test 3: outputs are correctly wired
# ---------------------------------------------------------------------------

run "verify_outputs" {
  command = plan

  variables {
    application_id = "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa"
  }

  assert {
    condition     = output.site_bucket == "mistral-review-landing"
    error_message = "output.site_bucket should equal the default bucket name."
  }

  assert {
    condition     = output.pipeline_id == scaleway_edge_services_pipeline.main.id
    error_message = "output.pipeline_id should equal the pipeline ID."
  }

  assert {
    condition     = output.site_url == "https://mistral-review.com"
    error_message = "output.site_url should be the HTTPS apex URL."
  }

  # With the default mock (non-empty default_fqdn), the API-computed value
  # is the canonical endpoint used as the ALIAS target.
  assert {
    condition     = output.pipeline_endpoint == "11111111-1111-1111-1111-111111111111.svc.edge.scw.cloud"
    error_message = "output.pipeline_endpoint should be the API-computed default FQDN when non-empty (no trailing dot)."
  }

  assert {
    condition     = output.apex_alias_target == "11111111-1111-1111-1111-111111111111.svc.edge.scw.cloud."
    error_message = "output.apex_alias_target should be pipeline_endpoint with exactly one trailing dot."
  }
}

# ---------------------------------------------------------------------------
# Test 4: custom domain name propagates correctly (apex only, no www)
# ---------------------------------------------------------------------------

run "custom_domain" {
  command = plan

  variables {
    application_id = "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa"
    domain_name    = "example.com"
  }

  assert {
    condition     = output.site_url == "https://example.com"
    error_message = "output.site_url should reflect the custom domain."
  }

  assert {
    condition     = length(scaleway_edge_services_dns_stage.main.fqdns) == 1
    error_message = "DNS stage should list only the apex FQDN for custom domains too."
  }

  assert {
    condition     = scaleway_edge_services_dns_stage.main.fqdns[0] == "example.com"
    error_message = "DNS stage FQDN should be the custom apex domain."
  }
}

# ---------------------------------------------------------------------------
# Test 5: custom error document is wired when explicitly set
# ---------------------------------------------------------------------------

run "custom_error_document" {
  command = plan

  variables {
    application_id = "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa"
    error_document = "404.html"
  }

  assert {
    condition     = length(scaleway_object_bucket_website_configuration.site.error_document) == 1
    error_message = "Error document block should be present when error_document is set."
  }

  assert {
    condition     = scaleway_object_bucket_website_configuration.site.error_document[0].key == "404.html"
    error_message = "Error document key should match the variable value."
  }
}

# ---------------------------------------------------------------------------
# Test 6: a custom application_id propagates into the exact bucket policy
# principal — the admin principal is built from var.application_id, not
# hardcoded and not looked up.
# ---------------------------------------------------------------------------

run "custom_application_id_principal" {
  command = plan

  variables {
    application_id = "bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb"
  }

  assert {
    condition     = jsondecode(scaleway_object_bucket_policy.site.policy).Statement[1].Principal.SCW == "application_id:bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb"
    error_message = "Admin bucket statement principal must be application_id:<the custom var.application_id>."
  }

  assert {
    condition     = jsondecode(scaleway_object_bucket_policy.site.policy).Statement[2].Principal.SCW == "application_id:bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb"
    error_message = "Admin objects statement principal must be application_id:<the custom var.application_id>."
  }

  # The public read statement is unaffected by the application_id.
  assert {
    condition     = jsondecode(scaleway_object_bucket_policy.site.policy).Statement[0].Principal == "*"
    error_message = "Public read statement must keep Principal: * regardless of application_id."
  }
}

# ---------------------------------------------------------------------------
# Test 7: empty default_fqdn with custom FQDNs (the run 52787723838 failure
# mode) — the apex ALIAS target must be derived from the pipeline UUID:
# <pipeline-uuid>.svc.edge.scw.cloud. (verified canonical endpoint format).
# The pipeline ID used here is the publicly documented example endpoint from
# the official Scaleway docs (edge-services/reference-content/cname-record),
# which publicly resolves — a realistic UUID, not a real identifier of this
# project.
# ---------------------------------------------------------------------------

run "empty_default_fqdn_derives_pipeline_uuid_endpoint" {
  command = plan

  variables {
    application_id = "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa"
  }

  override_resource {
    target = scaleway_edge_services_dns_stage.main
    values = {
      default_fqdn = ""
    }
  }

  override_resource {
    target = scaleway_edge_services_pipeline.main
    values = {
      id = "79778b1b-afbf-47a8-9609-f034ae28dfaf"
    }
  }

  assert {
    condition     = scaleway_domain_record.apex_alias.data == "79778b1b-afbf-47a8-9609-f034ae28dfaf.svc.edge.scw.cloud."
    error_message = "With an empty default_fqdn, the ALIAS target must be derived from the pipeline UUID: <pipeline-uuid>.svc.edge.scw.cloud. with exactly one trailing dot."
  }

  assert {
    condition     = output.pipeline_endpoint == "79778b1b-afbf-47a8-9609-f034ae28dfaf.svc.edge.scw.cloud"
    error_message = "output.pipeline_endpoint must be the derived canonical endpoint (no trailing dot) when default_fqdn is empty."
  }

  assert {
    condition     = output.apex_alias_target == "79778b1b-afbf-47a8-9609-f034ae28dfaf.svc.edge.scw.cloud."
    error_message = "output.apex_alias_target must be the derived endpoint with exactly one trailing dot."
  }

  assert {
    condition     = output.pipeline_default_fqdn == ""
    error_message = "output.pipeline_default_fqdn must expose the raw (empty) API-computed value."
  }
}

# ---------------------------------------------------------------------------
# Test 8: guard against an invalid pipeline ID when the endpoint is derived
# from it (default_fqdn empty) — the plan must fail closed on the apex
# ALIAS record precondition instead of creating an unresolvable record.
# ---------------------------------------------------------------------------

run "reject_invalid_pipeline_id_when_deriving_endpoint" {
  command = plan

  variables {
    application_id = "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa"
  }

  override_resource {
    target = scaleway_edge_services_dns_stage.main
    values = {
      default_fqdn = ""
    }
  }

  override_resource {
    target = scaleway_edge_services_pipeline.main
    values = {
      id = "not-a-uuid"
    }
  }

  expect_failures = [scaleway_domain_record.apex_alias]
}

# ---------------------------------------------------------------------------
# Test 9: guard against a malformed ALIAS target — a non-empty but invalid
# default_fqdn must fail the target precondition (fail closed) instead of
# creating an invalid DNS record.
# ---------------------------------------------------------------------------

run "reject_malformed_alias_target" {
  command = plan

  variables {
    application_id = "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa"
  }

  override_resource {
    target = scaleway_edge_services_dns_stage.main
    values = {
      default_fqdn = "not a valid fqdn"
    }
  }

  expect_failures = [scaleway_domain_record.apex_alias]
}
