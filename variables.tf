variable "environment" {
  description = "Deployment environment (dev/live)"
  type        = string
  default     = "dev"
}

variable "region" {
  description = "AWS region"
  type        = string
  default     = "eu-west-1"
}

variable "project_name" {
  description = "Project name for resource naming"
  type        = string
  default     = "brewing-data-api"
}

variable "api_gateway_name" {
  description = "Name of the API Gateway"
  type        = string
  default     = "brewing-data-gateway"
}

variable "api_key_quota_limit" {
  description = "The maximum number of requests that can be made in a time period"
  type        = number
  default     = 1000
}

variable "api_key_quota_period" {
  description = "The time period in which the rate limit applies (in seconds)"
  type        = number
  default     = 86400  # 24 hours
}
