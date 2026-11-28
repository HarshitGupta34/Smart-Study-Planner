import { useEffect, useState } from "react";
import DemoAuthContext from "./DemoAuthContext.js";
import { clearDemoAuth, readDemoAuth, writeDemoAuth } from "../utils/localStorage.js";
import { apiRequest, jsonBody } from "../utils/api.js";

export function DemoAuthProvider({ children }) {
  const [auth, setAuth] = useState(readDemoAuth);
  const user = auth?.user ?? null;
  const token = auth?.token ?? null;

  useEffect(() => {
    if (!user || token) return;
    let active = true;
    apiRequest("/auth/login", { method: "POST", body: jsonBody({ email: user.email, password: "legacy-demo-session" }) })
      .then((session) => {
        if (!active) return;
        const userInfo = { ...session.user, name: session.user.displayName };
        const nextAuth = { user: userInfo, token: session.token };
        writeDemoAuth(nextAuth);
        setAuth(nextAuth);
      })
      .catch(() => {
        if (active) { clearDemoAuth(); setAuth(null); }
      });
    return () => { active = false; };
  }, [user, token]);

  const signIn = async ({ email, password, displayName = "", mode = "login" }) => {
    const endpoint = mode === "register" ? "/auth/register" : "/auth/login";
    const session = await apiRequest(endpoint, {
      method: "POST",
      body: jsonBody({ email: email.trim().toLowerCase(), password, ...(mode === "register" ? { displayName: displayName.trim() } : {}) }),
    });
    const userInfo = { ...session.user, name: session.user.displayName };
    const nextAuth = { user: userInfo, token: session.token };
    writeDemoAuth(nextAuth);
    setAuth(nextAuth);
    return userInfo;
  };

  const signOut = () => {
    clearDemoAuth();
    setAuth(null);
  };

  return <DemoAuthContext.Provider value={{ user, token, signIn, signOut }}>{children}</DemoAuthContext.Provider>;
}
