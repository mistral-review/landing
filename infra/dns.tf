# ============================================================================
# DNS — lookup existing zone, manage only the apex ALIAS record
# ============================================================================
#
# The domain mistral-review.com is already registered with Scaleway Domains
# and its DNS zone already exists (NS: ns0.dom.scw.cloud / ns1.dom.scw.cloud).
# We do NOT create a zone and we do NOT touch unrelated records.
#
# We only manage the apex ALIAS record that points the root domain to the
# Edge Services pipeline's canonical endpoint. Scaleway DNS supports ALIAS
# records at the apex (CNAME flattening), which is the documented equivalent
# of ANAME/ALIAS for root domains.

# Look up the existing DNS zone (read-only, no creation).
data "scaleway_domain_zone" "existing" {
  domain    = var.domain_name
  subdomain = var.domain_zone_subdomain

  project_id = var.project_id != "" ? var.project_id : null
}

locals {
  # API-computed default FQDN of the DNS stage (provider attribute
  # default_fqdn, computed-only — verified in the schema of the vendored
  # provider v2.96.0). It is EMPTY when custom FQDNs are attached to the
  # stage: per the Scaleway SDK (edge_services v1beta1, DNSStageType), the
  # stage type is then "managed"/"custom" instead of "auto", and the API
  # does not populate default_fqdn. Deployment run 52787723838 failed
  # exactly here: the DNS stage was created with fqdns = [var.domain_name]
  # and default_fqdn came back "", which made the previous precondition
  # (default_fqdn != "") fail while creating this record.
  dns_stage_default_fqdn = scaleway_edge_services_dns_stage.main.default_fqdn

  # Canonical Edge Services endpoint used as the apex ALIAS target.
  # Prefer the API-computed default FQDN when it is non-empty; otherwise
  # derive the standard endpoint from the pipeline UUID:
  #     <pipeline-uuid>.svc.edge.scw.cloud
  # This format is verified against:
  #   - the official Scaleway docs (scaleway/docs-content,
  #     pages/edge-services/reference-content/cname-record.mdx and
  #     pages/edge-services/concepts.mdx): "the backend content is served
  #     through the standard Edge Services endpoint, e.g.
  #     pipeline-id.svc.edge.scw.cloud";
  #   - pages/edge-services/how-to/configure-custom-domain.mdx: the original
  #     endpoint "will continue to work after you add a customized domain";
  #   - public DNS (2026-12-30): the documented example endpoint
  #     79778b1b-afbf-47a8-9609-f034ae28dfaf.svc.edge.scw.cloud resolves
  #     (CNAME -> *.cache01.edge.scw.cloud, A/AAAA answers), while a random
  #     UUID under svc.edge.scw.cloud returns NXDOMAIN — the zone has no
  #     wildcard and the label is the pipeline UUID, not the pipeline name.
  pipeline_endpoint = local.dns_stage_default_fqdn != "" ? local.dns_stage_default_fqdn : "${scaleway_edge_services_pipeline.main.id}.svc.edge.scw.cloud"

  # ALIAS record data: exactly one trailing dot. The Scaleway DNS API stores
  # and returns ALIAS/CNAME targets as absolute FQDNs with a trailing dot
  # (e.g. "pipeline-id.svc.edge.scw.cloud."), and the provider does not
  # normalize ALIAS data in its DiffSuppressFunc (unlike CNAME/NS/MX), so
  # the configured value must include exactly one trailing dot to avoid a
  # perpetual diff. The official docs show the same trailing-dot form
  # (cname-record.mdx: "pipeline-id.svc.edge.scw.cloud.").
  apex_alias_target = format("%s.", trimsuffix(local.pipeline_endpoint, "."))
}

# Apex ALIAS record: mistral-review.com -> <pipeline canonical endpoint>
# This is the ONLY DNS record managed by this configuration.
# All other records in the zone (MX, TXT, other subdomains, ...) are preserved.
#
# Conflicting automatic records: the official docs
# (configure-custom-domain.mdx) state that when a custom subdomain is
# attached and the domain is managed with Scaleway Domains and DNS, Scaleway
# auto-generates the CNAME record and asks not to modify or delete it.
# Authoritative queries against ns0/ns1.dom.scw.cloud on 2026-12-30 show the
# mistral-review.com zone currently contains only its NS/SOA records — no
# automatic CNAME/ALIAS/A/AAAA at the apex and nothing at www — so no
# conflict exists today. If Scaleway ever auto-generates a record for the
# attached apex FQDN, creating this record would conflict (Scaleway DNS
# requires ALIAS/CNAME records to be unique per name); re-check with
#   dig @ns0.dom.scw.cloud mistral-review.com ANY +tcp
# before applying.
resource "scaleway_domain_record" "apex_alias" {
  dns_zone = data.scaleway_domain_zone.existing.id
  name     = "" # empty name = apex / root record
  type     = "ALIAS"
  data     = local.apex_alias_target
  ttl      = 3600

  project_id = var.project_id != "" ? var.project_id : null

  # The ALIAS target must exist before the record can be created.
  depends_on = [scaleway_edge_services_head_stage.main]

  lifecycle {
    # Guard against an invalid pipeline ID when the endpoint is derived from
    # it (default_fqdn empty): a malformed ID would produce an unresolvable
    # ALIAS target. When the API-computed default FQDN is non-empty it is
    # used as-is and this guard does not apply.
    precondition {
      condition = (
        local.dns_stage_default_fqdn != "" ||
        can(regex(
          "^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$",
          scaleway_edge_services_pipeline.main.id
        ))
      )
      error_message = "Cannot derive the Edge Services endpoint for the apex ALIAS record: the DNS stage default_fqdn is empty and the pipeline ID ('${scaleway_edge_services_pipeline.main.id}') is not a valid UUID. Expected the canonical endpoint <pipeline-uuid>.svc.edge.scw.cloud. Verify the pipeline was created successfully before managing the apex ALIAS record."
    }

    # Guard against an empty or malformed ALIAS target (defense in depth on
    # top of the construction above): format("%s.", trimsuffix("", "."))
    # would produce "." — a root-label record that is invalid as an ALIAS
    # target. The target must be a valid FQDN with at least one dot.
    precondition {
      condition = can(regex(
        "^[A-Za-z0-9]([A-Za-z0-9-]{0,61}[A-Za-z0-9])?(\\.[A-Za-z0-9]([A-Za-z0-9-]{0,61}[A-Za-z0-9])?)+$",
        local.pipeline_endpoint
      ))
      error_message = "The apex ALIAS target ('${local.pipeline_endpoint}') is empty or is not a valid FQDN. Expected the canonical Edge Services endpoint <pipeline-uuid>.svc.edge.scw.cloud (or the API-computed DNS stage default_fqdn when non-empty). Refusing to create an invalid DNS record."
    }
  }
}
