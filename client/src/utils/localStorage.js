const PLANNER_KEY = "smart-study-planner.demo.v1";
const AUTH_KEY = "smart-study-planner.auth.v1";

export function readPlannerState() {
  try {
    const stored = localStorage.getItem(PLANNER_KEY);
    return stored ? JSON.parse(stored) : null;
  } catch {
    return null;
  }
}

export function writePlannerState(state) {
  try {
    localStorage.setItem(PLANNER_KEY, JSON.stringify(state));
  } catch {
    // Keep the demo usable when browser storage is disabled or full.
  }
}

export function readDemoUser() {
  try {
    const stored = localStorage.getItem(AUTH_KEY) ?? sessionStorage.getItem(AUTH_KEY);
    return stored ? JSON.parse(stored) : null;
  } catch {
    return null;
  }
}

export function writeDemoUser(user, remember) {
  localStorage.removeItem(AUTH_KEY);
  sessionStorage.removeItem(AUTH_KEY);
  const storage = remember ? localStorage : sessionStorage;
  storage.setItem(AUTH_KEY, JSON.stringify(user));
}

export function clearDemoUser() {
  localStorage.removeItem(AUTH_KEY);
  sessionStorage.removeItem(AUTH_KEY);
}
