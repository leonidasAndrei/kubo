import { useState } from "react";
import { apiPost } from "../api/client";
import { useAuth } from "../context/AuthContext";

export default function AuthPage() {
  const { user, apartment, saveSession, logout } = useAuth();

  // Auth form state
  const [isRegister, setIsRegister] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  // Apartment onboarding state
  const [aptName, setAptName] = useState("");
  const [inviteCode, setInviteCode] = useState("");
  const [error, setError] = useState("");

  const handleAuthSubmit = async (e) => {
    e.preventDefault();
    setError("");
    try {
      if (isRegister) {
        const res = await apiPost("/auth/register", { name, email, password });
        saveSession(res.user, null);
      } else {
        const res = await apiPost("/auth/login", { email, password });
        saveSession(res.user, res.apartment);
      }
    } catch (err) {
      setError(err.message);
    }
  };

  const handleCreateApartment = async (e) => {
    e.preventDefault();
    setError("");
    try {
      const res = await apiPost("/auth/create-apartment", {
        user_id: user.id,
        name: aptName,
      });
      saveSession(res.user, res.apartment);
    } catch (err) {
      setError(err.message);
    }
  };

  const handleJoinApartment = async (e) => {
    e.preventDefault();
    setError("");
    try {
      const res = await apiPost("/auth/join-apartment", {
        user_id: user.id,
        invite_code: inviteCode,
      });
      saveSession(res.user, res.apartment);
    } catch (err) {
      setError(err.message);
    }
  };

  const handleAcceptRules = async () => {
    setError("");
    try {
      const res = await apiPost("/auth/accept-rules", { user_id: user.id });
      saveSession(res.user, apartment);
    } catch (err) {
      setError(err.message);
    }
  };

  // GATE 1: Not logged in yet
  if (!user) {
    return (
      <div className="auth-container">
        <h1>kubo</h1>
        <p>{isRegister ? "There's room for you here!" : "Good to have you back!"}</p>
        {error && <p className="error-msg">{error}</p>}

        <form onSubmit={handleAuthSubmit}>
          {isRegister && (
            <input
              type="text"
              placeholder="Name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
            />
          )}
          <input
            type="email"
            placeholder="Emai"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
          <input
            type="password"
            placeholder="Password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
          <button type="submit">{isRegister ? "Register" : "Login"}</button>
        </form>

        <button className="link-btn" onClick={() => setIsRegister(!isRegister)}>
          {isRegister ? "Already part of Kubo? Log in" : "New to Kubo? Create an account"}
        </button>
      </div>
    );
  }

  // GATE 2: Logged in, but no apartment yet
  if (!user.apartment_id) {
    return (
      <div className="auth-container">
        <h2>Welcome, {user.name}!</h2>
        <p>Join an existing apartment or start a new one.</p>
        {error && <p className="error-msg">{error}</p>}

        <form onSubmit={handleJoinApartment}>
          <h3>Join with Invite Code</h3>
          <input
            type="text"
            placeholder="e.g. KUBO-MODENA"
            value={inviteCode}
            onChange={(e) => setInviteCode(e.target.value)}
            required
          />
          <button type="submit">Join Apartment</button>
        </form>

        <hr />

        <form onSubmit={handleCreateApartment}>
          <h3>Create New Apartment</h3>
          <input
            type="text"
            placeholder="Apartment Name (e.g. Via Emilia 42)"
            value={aptName}
            onChange={(e) => setAptName(e.target.value)}
            required
          />
          <button type="submit">Create & Become Admin</button>
        </form>

        <button className="link-btn" onClick={logout}>Logout</button>
      </div>
    );
  }

  // GATE 3: Joined apartment, but hasn't accepted house rules
  return (
    <div className="auth-container">
      <h2>House Rules — {apartment?.name}</h2>
      <p>You must read and accept the apartment rules before entering.</p>
      {error && <p className="error-msg">{error}</p>}

      <pre className="rules-box">{apartment?.rules_text}</pre>

      <button onClick={handleAcceptRules}>I Accept the Rules</button>
      <button className="link-btn" onClick={logout}>Logout</button>
    </div>
  );
}