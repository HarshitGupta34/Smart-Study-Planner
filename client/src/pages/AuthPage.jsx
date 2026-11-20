import { useState } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import { useDemoAuth } from "../context/useDemoAuth.js";

export default function AuthPage() {
  const [mode, setMode] = useState("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [remember, setRemember] = useState(true);
  const [message, setMessage] = useState("");
  const { user, signIn } = useDemoAuth();
  const navigate = useNavigate();

  if (user) return <Navigate to="/dashboard" replace />;

  const changeMode = (nextMode) => {
    setMode(nextMode);
    setMessage("");
  };

  const submit = async (event) => {
    event.preventDefault();
    const cleanEmail = email.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setMessage("Enter a valid email address to continue.");
      return;
    }
    if (password.length < 8) {
      setMessage("Use at least 8 characters for the demo password.");
      return;
    }
    if (mode === "register" && !name.trim()) {
      setMessage("Enter your name to create a demo profile.");
      return;
    }
    if (mode === "register" && password !== confirmPassword) {
      setMessage("The passwords do not match.");
      return;
    }
    try {
      await signIn(cleanEmail, remember, mode === "register" ? name : "", mode);
      navigate("/dashboard");
    } catch (requestError) {
      setMessage(requestError.message || "Could not start your demo session. Check that the API is running.");
    }
  };

  return (
    <main className="auth-page">
      <section className="auth-hero" aria-label="Smart Study Planner introduction">
        <div className="auth-brand"><span className="brand-mark">S</span><strong>Smart Study Planner</strong></div>
        <div className="auth-pitch">
          <h1>Plan smart.<br />Study <span>better.</span></h1>
          <p>Subjects, tasks, exams and a personalised daily schedule, all in one place.</p>
        </div>
        <span className="hero-orb hero-orb-large" />
        <span className="hero-orb hero-orb-small" />
        <span className="hero-orb hero-orb-bottom" />
      </section>
      <section className="auth-panel">
        <div className="auth-card">
          <div className="auth-tabs" role="tablist" aria-label="Authentication mode">
            <button type="button" role="tab" aria-selected={mode === "login"} className={mode === "login" ? "selected" : ""} onClick={() => changeMode("login")}>Login</button>
            <button type="button" role="tab" aria-selected={mode === "register"} className={mode === "register" ? "selected" : ""} onClick={() => changeMode("register")}>Register</button>
          </div>
          <h2>{mode === "login" ? "Welcome back 👋" : "Create your account ✨"}</h2>
          <p className="auth-subtitle">Demo account sign-in · passwords are not stored and this is not production authentication</p>
          <form className="auth-form" onSubmit={submit} noValidate>
            {mode === "register" && <label>Name<input autoComplete="name" value={name} onChange={(event) => setName(event.target.value)} placeholder="Your name" /></label>}
            <label>Email<input type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="harshit@student.com" /></label>
            <label>Password<input type="password" autoComplete={mode === "login" ? "current-password" : "new-password"} value={password} onChange={(event) => setPassword(event.target.value)} placeholder="At least 8 characters" /></label>
            {mode === "register" && <label>Confirm password<input type="password" autoComplete="new-password" value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} placeholder="Re-enter password" /></label>}
            {mode === "login" && <div className="auth-options"><label className="remember-option"><input type="checkbox" checked={remember} onChange={(event) => setRemember(event.target.checked)} /> Remember me</label><button type="button" className="text-button" onClick={() => setMessage("Password recovery is not connected in this local demo.")}>Forgot password?</button></div>}
            {message && <p className="form-message" role="alert">{message}</p>}
            <button className="primary-button auth-submit" type="submit">{mode === "login" ? "Login →" : "Create account →"}</button>
          </form>
          <p className="auth-switch">{mode === "login" ? <>New here? <button type="button" className="text-button" onClick={() => changeMode("register")}>Create an account</button></> : <>Already registered? <button type="button" className="text-button" onClick={() => changeMode("login")}>Log in</button></>}</p>
        </div>
      </section>
    </main>
  );
}
