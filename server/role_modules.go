package main

// getRoleContext returns role-specific instructions or context.
// Currently returns empty strings as placeholders for future expansion.
func getRoleContext(role string) string {
	switch role {
	case "sales":
		return ""
	case "tech":
		return ""
	case "admin":
		return ""
	case "graduate-trainee":
		return ""
	case "customer-service":
		return ""
	default:
		return ""
	}
}
