import { useState } from "react";
import { apiPost } from "../api/client";
import { useAuth } from "../context/AuthContext";

export default function AuthPage() {
  const { user, apartment, saveSession, logout } = useAuth();

  // Auth tabs: "login" | "register"
  const [authTab, setAuthTab] = useState("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  // Onboarding tabs: "join" | "create"
  const [onboardTab, setOnboardTab] = useState("join");
  const [inviteCode, setInviteCode] = useState("");
  const [aptName, setAptName] = useState("");
  const [maxMembers, setMaxMembers] = useState(4);
  const [rulesText, setRulesText] = useState(
    "1. Wash dishes within 12 hours of cooking.\n2. Take out TARI / recycling on Tuesday & Friday nights.\n3. Alert the group 24h before bringing overnight guests."
  );

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  // --- STAGE 1: LOGIN / REGISTER ---
  const handleAuthSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError("");
    try {
      if (authTab === "login") {
        const res = await apiPost("/auth/login", { email, password });
        saveSession(res.user, res.apartment);
      } else {
        const res = await apiPost("/auth/register", { name, email, password });
        saveSession(res.user, null);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const quickDemoLogin = async (demoEmail) => {
    setLoading(true);
    setError("");
    try {
      const res = await apiPost("/auth/login", {
        email: demoEmail,
        password: "password123",
      });
      saveSession(res.user, res.apartment);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  // --- STAGE 2: ONBOARDING (JOIN OR CREATE APARTMENT) ---
  const handleOnboardingSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError("");
    try {
      if (onboardTab === "join") {
        const res = await apiPost("/auth/join-apartment", {
          user_id: user.id,
          invite_code: inviteCode,
        });
        saveSession(res.user, res.apartment);
      } else {
        const res = await apiPost("/auth/create-apartment", {
          user_id: user.id,
          name: aptName,
          max_members: Number(maxMembers),
          rules_text: rulesText,
        });
        saveSession(res.user, res.apartment);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  // --- STAGE 3: HOUSE RULES GATE ---
  const handleAcceptRules = async () => {
    setLoading(true);
    setError("");
    try {
      const res = await apiPost("/auth/accept-rules", { user_id: user.id });
      saveSession(res.user, apartment);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-split-wrapper">
      {/* LEFT PANEL: BRAND STORY & CUSTOM ILLUSTRATION */}
      <div className="auth-showcase">
        <div className="auth-showcase-inner">
          <div className="brand-row" style={{ padding: 0, marginBottom: "1.75rem" }}>
            <div className="brand-logo">
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z" />
                <polyline points="3.27 6.96 12 12.01 20.73 6.96" />
                <line x1="12" y1="22.08" x2="12" y2="12" />
              </svg>
            </div>
            <div>
              <div className="brand">kubo</div>
            </div>
          </div>

          <h1 className="auth-headline">
            Shared living, minus the passive-aggressive sticky notes.
          </h1>
          <p className="auth-subcopy">
            Split utility bills fairly when roommates travel, track monthly rent shares,
            gamify chores, and settle debts with zero friction.
          </p>

        </div>
      </div>

      {/* RIGHT PANEL: INTERACTIVE AUTH / ONBOARDING / RULES CARD */}
      <div className="auth-form-side">
        <div className="auth-card fade-in">
          {error && <p className="error-msg">{error}</p>}

          {/* STAGE 1: NOT LOGGED IN */}
          {!user && (
            <>
              <div className="segmented-tabs">
                <button
                  type="button"
                  className={authTab === "login" ? "seg-tab active" : "seg-tab"}
                  onClick={() => {
                    setAuthTab("login");
                    setError("");
                  }}
                >
                  Sign In
                </button>
                <button
                  type="button"
                  className={authTab === "register" ? "seg-tab active" : "seg-tab"}
                  onClick={() => {
                    setAuthTab("register");
                    setError("");
                  }}
                >
                  Create Account
                </button>
              </div>

              <h2 style={{ marginBottom: "0.3rem" }}>
                {authTab === "login" ? "Welcome back" : "Join kubo"}
              </h2>
              <p className="muted" style={{ marginBottom: "1.25rem" }}>
                {authTab === "login"
                  ? "Enter your credentials to access your apartment hub."
                  : "Create your roommate profile in seconds."}
              </p>

              <form onSubmit={handleAuthSubmit} className="auth-stack">
                {authTab === "register" && (
                  <div className="input-group">
                    <label>Full Name</label>
                    <input
                      type="text"
                      placeholder="e.g. Marco Rossi"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      required
                    />
                  </div>
                )}

                <div className="input-group">
                  <label>Email</label>
                  <input
                    type="email"
                    placeholder="example@email.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                  />
                </div>

                <div className="input-group">
                  <label>Password</label>
                  <input
                    type="password"
                    placeholder="••••••••"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                  />
                </div>

                <button type="submit" className="btn-full" disabled={loading}>
                  {loading
                    ? "Please wait..."
                    : authTab === "login"
                    ? "Sign In"
                    : "Create Account"}
                </button>
              </form>

              {/* Quick Demo Account Switcher */}
              {authTab === "login" && (
                <div className="demo-box">
                  <small className="muted">Quick Demo Login (Password: <code>password123</code>)</small>
                  <div className="demo-pills">
                    <button
                      type="button"
                      className="archive-btn"
                      onClick={() => quickDemoLogin("andrei@kubo.it")}
                    >
                      Andrei (Admin)
                    </button>
                    <button
                      type="button"
                      className="archive-btn"
                      onClick={() => quickDemoLogin("giada@kubo.it")}
                    >
                      Giada (Member)
                    </button>
                    <button
                      type="button"
                      className="archive-btn"
                      onClick={() => quickDemoLogin("ilaria@kubo.it")}
                    >
                      Ilaria (Rules Gate)
                    </button>
                  </div>
                </div>
              )}
            </>
          )}

          {/* STAGE 2: LOGGED IN, NO APARTMENT YET */}
          {user && !user.apartment_id && (
            <>
              <div className="card-header-row" style={{ marginBottom: "0.75rem" }}>
                <span className="badge badge-info">Signed in as {user.name}</span>
                <button type="button" className="link-btn" onClick={logout}>
                  Sign out
                </button>
              </div>

              <div className="segmented-tabs">
                <button
                  type="button"
                  className={onboardTab === "join" ? "seg-tab active" : "seg-tab"}
                  onClick={() => {
                    setOnboardTab("join");
                    setError("");
                  }}
                >
                  Join with Code
                </button>
                <button
                  type="button"
                  className={onboardTab === "create" ? "seg-tab active" : "seg-tab"}
                  onClick={() => {
                    setOnboardTab("create");
                    setError("");
                  }}
                >
                  Create New Flat
                </button>
              </div>

              <form onSubmit={handleOnboardingSubmit} className="auth-stack">
                {onboardTab === "join" ? (
                  <>
                    <h2 style={{ marginBottom: "0.25rem" }}>Enter Invite Code</h2>
                    <p className="muted" style={{ marginBottom: "0.75rem" }}>
                      Ask your apartment admin for the 6-character code (e.g. <code>KUBO-MODENA</code>).
                    </p>
                    <div className="input-group">
                      <label>Apartment Code</label>
                      <input
                        type="text"
                        placeholder="KUBO-MODENA"
                        value={inviteCode}
                        onChange={(e) => setInviteCode(e.target.value.toUpperCase())}
                        style={{ textTransform: "uppercase", letterSpacing: "0.08em", fontWeight: 700 }}
                        required
                      />
                    </div>
                    <button type="submit" className="btn-full" disabled={loading}>
                      {loading ? "Joining..." : "Join Apartment →"}
                    </button>
                  </>
                ) : (
                  <>
                    <h2 style={{ marginBottom: "0.25rem" }}>Set Up Your Flat</h2>
                    <p className="muted" style={{ marginBottom: "0.75rem" }}>
                      You will automatically become the Apartment Admin.
                    </p>
                    <div className="input-group">
                      <label>Apartment Name / Address</label>
                      <input
                        type="text"
                        placeholder="e.g. Via Emilia Centro 42"
                        value={aptName}
                        onChange={(e) => setAptName(e.target.value)}
                        required
                      />
                    </div>
                    <div className="input-group">
                      <label>Maximum Roommates</label>
                      <input
                        type="number"
                        min="1"
                        max="20"
                        value={maxMembers}
                        onChange={(e) => setMaxMembers(e.target.value)}
                        required
                      />
                    </div>
                    <div className="input-group">
                      <label>House Rules Charter</label>
                      <textarea
                        rows="3"
                        value={rulesText}
                        onChange={(e) => setRulesText(e.target.value)}
                        required
                      />
                    </div>
                    <button type="submit" className="btn-full" disabled={loading}>
                      {loading ? "Creating..." : "Create Apartment →"}
                    </button>
                  </>
                )}
              </form>
            </>
          )}

          {/* STAGE 3: RULES GATE */}
          {user && user.apartment_id && !user.rules_accepted && (
            <div className="auth-stack">
              <div className="card-header-row">
                <span className="badge badge-warn">House Charter Agreement</span>
                <button type="button" className="link-btn" onClick={logout}>
                  Sign out
                </button>
              </div>

              <h2 style={{ marginBottom: "0.25rem" }}>
                Welcome to {apartment?.name || "your apartment"}!
              </h2>
              <p className="muted" style={{ margin: 0 }}>
                Before accessing the dashboard, treasury, or rent tracker, please read and agree to the house rules:
              </p>

              <div className="rules-scroll-box">
                {apartment?.rules_text || "1. Clean up after yourself.\n2. Respect quiet hours."}
              </div>

              <button
                type="button"
                className="btn-full"
                onClick={handleAcceptRules}
                disabled={loading}
              >
                {loading ? "Saving..." : "I Agree to the House Rules ✓"}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}