# ============================================================================
# DNS — lookup existing zone, manage only the apex ALIAS record
# ============================================================================
#
# The domain mistral-review.com is already registered with Scaleway Domains
# and its DNS zone already exists (NS: ns0.dom.scw.cloud / ns1.dom.scw.cloud).
# We do NOT create a zone and we do NOT touch unrelated records.
#
# We only manage the apex ALIAS record that points the root domain to the
# Edge Services pipeline's default FQDN. Scaleway DNS supports ALIAS records
# at the apex (CNAME flattening), which is the documented equivalent of
# ANAME/ALIAS for root domains.

# Look up the existing DNS zone (read-only, no creation).
data "scaleway_domain_zone" "existing" {
  domain    = var.domain_name
  subdomain = var.domain_zone_subdomain

  project_id = var.project_id != "" ? var.project_id : null
}

# Apex ALIAS record: mistral-review.com -> <pipeline default FQDN>
# This is the ONLY DNS record managed by this configuration.
# All other records in the zone (MX, TXT, other subdomains, ...) are preserved.
#
# The Scaleway DNS API stores and returns ALIAS/CNAME targets as absolute FQDNs
# with a trailing dot (e.g. "pipeline-id.svc.edge.scw.cloud."). The provider does
# not normalize ALIAS data in its DiffSuppressFunc (unlike CNAME/NS/MX), so the
# configured value must include exactly one trailing dot to avoid a perpetual
# diff. See the provider's domain_record documentation example:
#   data = "web.${var.dns_zone}."
resource "scaleway_domain_record" "apex_alias" {
  dns_zone = data.scaleway_domain_zone.existing.id
  name     = "" # empty name = apex / root record
  type     = "ALIAS"
  data     = format("%s.", trimsuffix(scaleway_edge_services_dns_stage.main.default_fqdn, "."))
  ttl      = 3600

  project_id = var.project_id != "" ? var.project_id : null

  # The ALIAS target must exist before the record can be created.
  depends_on = [scaleway_edge_services_head_stage.main]

  lifecycle {
    # Guard against an empty default_fqdn: format("%s.", trimsuffix("", "."))
    # would produce "." — a root-label record that is invalid as an ALIAS
    # target. The DNS stage default_fqdn is computed by the Scaleway API
    # after the pipeline is activated; if it is still empty at plan time,
    # the pipeline may not be fully provisioned.
    precondition {
      condition     = scaleway_edge_services_dns_stage.main.default_fqdn != ""
      error_message = "Edge Services DNS stage default_fqdn is empty — the pipeline may not be fully provisioned yet. Ensure the head stage is active and the DNS stage has been created before managing the apex ALIAS record."
    }
  }
}
