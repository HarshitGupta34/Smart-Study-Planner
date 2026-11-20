import { useState } from "react";
import DemoAuthContext from "./DemoAuthContext.js";
import { clearDemoUser, readDemoUser, writeDemoUser } from "../utils/localStorage.js";

export function DemoAuthProvider({ children }) {
  const [user, setUser] = useState(readDemoUser);

  const signIn = (email, remember = false, displayName = "") => {
    const userInfo = {
      email: email.trim().toLowerCase(),
      name: displayName.trim() || email.split("@")[0].split(/[._-]/).filter(Boolean).map((part) => part[0].toUpperCase() + part.slice(1)).join(" ") || "Student",
    };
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
