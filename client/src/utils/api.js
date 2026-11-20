const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || "/api/v1").replace(/\/$/, "");
const AUTH_KEY = "smart-study-planner.auth.v1";

function currentUserId() {
  try {
    const stored = localStorage.getItem(AUTH_KEY) ?? sessionStorage.getItem(AUTH_KEY);
    return stored ? JSON.parse(stored)?.id : undefined;
  } catch {
    return undefined;
  }
}

export async function apiRequest(path, options = {}) {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    headers: {
      ...(options.body ? { "Content-Type": "application/json" } : {}),
      ...(currentUserId() ? { "X-User-Id": currentUserId() } : {}),
      ...options.headers,
    },
  });

  if (response.status === 204) return null;
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(payload.error || `Request failed (${response.status}).`);
  return payload.data ?? payload;
}

export const jsonBody = (value) => JSON.stringify(value);
