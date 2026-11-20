// Requests that omit X-User-Id fall back to this legacy local demo identity.
// X-User-Id only selects a demo data partition; it is not production authentication.
export const DEMO_USER_ID = "11111111-1111-4111-8111-111111111111";
