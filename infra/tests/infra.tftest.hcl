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

  mock_data "scaleway_iam_api_key" {
    defaults = {
      application_id = "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa"
      user_id        = ""
      created_at     = "2026-01-01T00:00:00Z"
      updated_at     = "2026-01-01T00:00:00Z"
      editable       = true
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
      default_fqdn = "mistral-review-landing.svc.edge.scw.cloud"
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

# ---------------------------------------------------------------------------
# Test 1: all variables have valid defaults and the plan succeeds.
# No variables are passed — every variable must have a usable default so
# the CI workflow can run tofu plan/apply without a tfvars file.
# With no access_key, the bucket policy has only the public-read statement.
# ---------------------------------------------------------------------------

run "validate_full_plan" {
  command = plan

  # No variables block: verify all defaults work.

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
  # normalize ALIAS data in DiffSuppressFunc).
  assert {
    condition     = scaleway_domain_record.apex_alias.data == "mistral-review-landing.svc.edge.scw.cloud."
    error_message = "ALIAS data must end with exactly one trailing dot."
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
}

# ---------------------------------------------------------------------------
# Test 2: bucket policy with NO access_key — only the public-read statement.
# The admin principal statements are omitted (try() returns "").
# ---------------------------------------------------------------------------

run "bucket_policy_no_access_key" {
  command = plan

  assert {
    condition     = length(jsondecode(scaleway_object_bucket_policy.site.policy).Statement) == 1
    error_message = "Without access_key, bucket policy must have only 1 statement (public read)."
  }

  assert {
    condition     = jsondecode(scaleway_object_bucket_policy.site.policy).Version == "2023-04-17"
    error_message = "Bucket policy must use Version 2023-04-17."
  }

  assert {
    condition     = jsondecode(scaleway_object_bucket_policy.site.policy).Statement[0].Principal == "*"
    error_message = "Public read statement must use Principal: * (anonymous/everyone)."
  }

  assert {
    condition     = jsondecode(scaleway_object_bucket_policy.site.policy).Statement[0].Action == ["s3:GetObject"]
    error_message = "Public read statement must only allow s3:GetObject."
  }

  assert {
    condition     = jsondecode(scaleway_object_bucket_policy.site.policy).Statement[0].Resource == ["mistral-review-landing/*"]
    error_message = "Public read must apply to objects only (bucket/*), not the bucket itself."
  }
}

# ---------------------------------------------------------------------------
# Test 3: bucket policy WITH access_key — admin statements use the looked-up
# application_id principal (NOT project_id:), with specific non-broad actions.
# ---------------------------------------------------------------------------

run "bucket_policy_with_access_key" {
  command = plan

  variables {
    access_key = "SCWABCDEFGHIJKLMNOPQ"
  }

  assert {
    condition     = length(jsondecode(scaleway_object_bucket_policy.site.policy).Statement) == 3
    error_message = "With access_key, bucket policy must have 3 statements (public read + admin bucket + admin objects)."
  }

  # Statement 0: public read (unchanged)
  assert {
    condition     = jsondecode(scaleway_object_bucket_policy.site.policy).Statement[0].Principal == "*"
    error_message = "Statement 0 must be the public read statement."
  }

  # Statement 1: admin bucket-level actions
  assert {
    condition     = jsondecode(scaleway_object_bucket_policy.site.policy).Statement[1].Principal.SCW == "application_id:aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa"
    error_message = "Admin principal must use application_id: format (from scaleway_iam_api_key data source), NOT project_id:."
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

  assert {
    condition     = contains(jsondecode(scaleway_object_bucket_policy.site.policy).Statement[1].Action, "s3:ListBucket")
    error_message = "Admin bucket statement must include s3:ListBucket for provider/CI operations."
  }

  assert {
    condition     = contains(jsondecode(scaleway_object_bucket_policy.site.policy).Statement[1].Action, "s3:PutBucketPolicy")
    error_message = "Admin bucket statement must include s3:PutBucketPolicy for policy management."
  }

  # Statement 2: admin object-level actions
  assert {
    condition     = jsondecode(scaleway_object_bucket_policy.site.policy).Statement[2].Principal.SCW == "application_id:aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa"
    error_message = "Admin objects statement must use the same application_id principal."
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
}

# ---------------------------------------------------------------------------
# Test 4: outputs are correctly wired
# ---------------------------------------------------------------------------

run "verify_outputs" {
  command = plan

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
}

# ---------------------------------------------------------------------------
# Test 5: custom domain name propagates correctly (apex only, no www)
# ---------------------------------------------------------------------------

run "custom_domain" {
  command = plan

  variables {
    domain_name = "example.com"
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
# Test 6: custom error document is wired when explicitly set
# ---------------------------------------------------------------------------

run "custom_error_document" {
  command = plan

  variables {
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
