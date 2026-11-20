import { useEffect, useState } from "react";
import DemoAuthContext from "./DemoAuthContext.js";
import { clearDemoUser, readDemoUser, writeDemoUser } from "../utils/localStorage.js";
import { apiRequest, jsonBody } from "../utils/api.js";

export function DemoAuthProvider({ children }) {
  const [user, setUser] = useState(readDemoUser);

  useEffect(() => {
    if (!user || user.id) return;
    let active = true;
    apiRequest("/auth/session", { method: "POST", body: jsonBody({ email: user.email, displayName: user.name, mode: "login" }) })
      .then(({ user: storedUser }) => {
        if (!active) return;
        const userInfo = { ...storedUser, name: storedUser.displayName };
        writeDemoUser(userInfo, true);
        setUser(userInfo);
      })
      .catch(() => {
        if (active) { clearDemoUser(); setUser(null); }
      });
    return () => { active = false; };
  }, [user]);

  const signIn = async (email, remember = false, displayName = "", mode = "login") => {
    const cleanEmail = email.trim().toLowerCase();
    const { user: storedUser } = await apiRequest("/auth/session", {
      method: "POST",
      body: jsonBody({ email: cleanEmail, displayName: displayName.trim(), mode }),
    });
    const userInfo = { ...storedUser, name: storedUser.displayName };
    writeDemoUser(userInfo, remember);
    setUser(userInfo);
    return userInfo;
  };

  const signOut = () => {
    clearDemoUser();
    setUser(null);
  };

  return <DemoAuthContext.Provider value={{ user, signIn, signOut }}>{children}</DemoAuthContext.Provider>;
}
