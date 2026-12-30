output "site_bucket" {
  description = "Name of the Object Storage bucket hosting the static site files."
  value       = scaleway_object_bucket.site.name
}

output "edge_services_plan_name" {
  description = "Name of the Edge Services pricing plan the project is subscribed to (prerequisite for pipeline creation)."
  value       = scaleway_edge_services_plan.main.name
}

output "pipeline_id" {
  description = "ID of the Edge Services pipeline serving the site."
  value       = scaleway_edge_services_pipeline.main.id
}

output "site_url" {
  description = "Public HTTPS URL of the site (apex domain served through Edge Services)."
  value       = "https://${var.domain_name}"
}

output "pipeline_default_fqdn" {
  description = "Default FQDN assigned by Scaleway to the Edge Services DNS stage. Used as the ALIAS target for the apex record."
  value       = scaleway_edge_services_dns_stage.main.default_fqdn
}

output "bucket_website_endpoint" {
  description = "Direct S3 website endpoint of the origin bucket. Do not share publicly; traffic should go through Edge Services."
  value       = scaleway_object_bucket_website_configuration.site.website_endpoint
  sensitive   = false
}

output "dns_zone_id" {
  description = "ID of the existing DNS zone that was looked up (read-only)."
  value       = data.scaleway_domain_zone.existing.id
}
