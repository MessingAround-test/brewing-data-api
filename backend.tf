terraform {
  backend "s3" {
    # This will be configured per workspace
    # Example: bucket = "brewing-data-api-tfstate-${var.environment}"
    # key    = "terraform.tfstate"
    # region = var.region
  }
}
