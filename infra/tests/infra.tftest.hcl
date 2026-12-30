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
      id = "fr-par/mistral-review-landing-site"
    }
  }

  mock_resource "scaleway_object_bucket_website_configuration" {
    defaults = {
      id               = "fr-par/mistral-review-landing-site"
      website_domain   = "mistral-review-landing-site.s3-website.fr-par.scw.cloud"
      website_endpoint = "http://mistral-review-landing-site.s3-website.fr-par.scw.cloud"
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
      default_fqdn = "mistral-review-landing.edge.scw.cloud"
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
# Test 1: all variables have valid defaults and the plan succeeds
# ---------------------------------------------------------------------------

run "validate_full_plan" {
  command = plan

  variables {
    site_bucket_name = "mistral-review-landing-site"
  }

  assert {
    condition     = scaleway_object_bucket.site.name == "mistral-review-landing-site"
    error_message = "Site bucket name should match the input variable."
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

  assert {
    condition     = length(scaleway_edge_services_dns_stage.main.fqdns) == 2
    error_message = "DNS stage should list apex and www FQDNs."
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

  assert {
    condition     = scaleway_object_bucket_website_configuration.site.index_document[0].suffix == "index.html"
    error_message = "Index document should default to index.html."
  }

  assert {
    condition     = scaleway_object_bucket_website_configuration.site.error_document[0].key == "404.html"
    error_message = "Error document should default to 404.html."
  }
}

# ---------------------------------------------------------------------------
# Test 2: outputs are correctly wired
# ---------------------------------------------------------------------------

run "verify_outputs" {
  command = plan

  variables {
    site_bucket_name = "mistral-review-landing-site"
  }

  assert {
    condition     = output.site_bucket == "mistral-review-landing-site"
    error_message = "output.site_bucket should equal the bucket name."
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
# Test 3: custom domain name propagates correctly
# ---------------------------------------------------------------------------

run "custom_domain" {
  command = plan

  variables {
    site_bucket_name = "mistral-review-landing-site"
    domain_name      = "example.com"
  }

  assert {
    condition     = output.site_url == "https://example.com"
    error_message = "output.site_url should reflect the custom domain."
  }

  assert {
    condition     = contains(scaleway_edge_services_dns_stage.main.fqdns, "example.com")
    error_message = "DNS stage FQDNs should include the custom apex domain."
  }

  assert {
    condition     = contains(scaleway_edge_services_dns_stage.main.fqdns, "www.example.com")
    error_message = "DNS stage FQDNs should include the www subdomain."
  }
}
