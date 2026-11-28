const AUTH_KEY = "smart-study-planner.auth.v1";

export function readDemoAuth() {
  try {
    const stored = localStorage.getItem(AUTH_KEY) ?? sessionStorage.getItem(AUTH_KEY);
    if (!stored) return null;
    const parsed = JSON.parse(stored);
    return parsed?.user ? parsed : { user: parsed, token: null };
  } catch {
    return null;
  }
}

export function writeDemoAuth(auth) {
  sessionStorage.removeItem(AUTH_KEY);
  localStorage.setItem(AUTH_KEY, JSON.stringify({ user: auth.user, token: auth.token }));
}

export function clearDemoAuth() {
  localStorage.removeItem(AUTH_KEY);
  sessionStorage.removeItem(AUTH_KEY);
}
