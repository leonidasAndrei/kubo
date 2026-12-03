import { useState } from "react";
import {
  UserCircle,
  Mail,
  Home,
  Plane,
  LogOut,
  CalendarDays,
  Euro,
  Sparkles,
  ShieldCheck,
  ScrollText,
  Save,
  KeyRound,
  Settings,
  X,
} from "lucide-react";
import { apiPatch, apiPost } from "../api/client";
import { useAuth } from "../context/AuthContext";

export default function UserProfile() {
  const { user, apartment, saveSession } = useAuth();

  const [name, setName] = useState(user?.name || "");
  const [email, setEmail] = useState(user?.email || "");
  const [isEditingProfile, setIsEditingProfile] = useState(false);
  const [saving, setSaving] = useState(false);
  const [togglingStatus, setTogglingStatus] = useState(false);
  const [error, setError] = useState("");
  const [toast, setToast] = useState("");

  const showToast = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(""), 3500);
  };

  // Compute human-readable tenure in the apartment
  const getTenureInfo = () => {
    if (!user?.created_at) {
      return { duration: "Active Member", joinedLabel: "Current resident" };
    }
    const joined = new Date(user.created_at);
    const now = new Date();
    const diffDays = Math.max(1, Math.floor((now - joined) / (1000 * 60 * 60 * 24)));

    let duration = `${diffDays} day${diffDays === 1 ? "" : "s"}`;
    if (diffDays >= 365) {
      const yrs = Math.floor(diffDays / 365);
      duration = `${yrs} yr${yrs === 1 ? "" : "s"}`;
    } else if (diffDays >= 30) {
      const mos = Math.floor(diffDays / 30);
      duration = `${mos} month${mos === 1 ? "" : "s"}`;
    }

    const joinedLabel = `Since ${joined.toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
    })}`;

    return { duration, joinedLabel };
  };

  const tenure = getTenureInfo();

  // --- UPDATE NAME & EMAIL ---
  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError("");
    try {
      const res = await apiPatch(`/user/${user.id}`, { name, email });
      const updatedUser = res.user || res;
      saveSession(updatedUser, apartment);
      setIsEditingProfile(false);
      showToast("Personal details updated!");
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleCancelEdit = () => {
    setName(user?.name || "");
    setEmail(user?.email || "");
    setIsEditingProfile(false);
    setError("");
  };

  // --- LITERAL SWITCH: HOME / OUT OF TOWN ---
  const handleToggleAway = async () => {
    if (togglingStatus) return;
    setTogglingStatus(true);
    setError("");
    try {
      const res = await apiPatch(`/user/${user.id}/out-of-town`, {});
      const updatedUser = res.user;
      saveSession(updatedUser, apartment);
      showToast(
        updatedUser.is_out_of_town
          ? "Status set to Out of Town (exempt from Present-Only bills & Slacker Tax)."
          : "Welcome back! Status set to At Home."
      );
    } catch (err) {
      setError(err.message);
    } finally {
      setTogglingStatus(false);
    }
  };

  // --- LEAVE APARTMENT ---
  const handleLeaveApartment = async () => {
    if (
      !window.confirm(
        `Are you sure you want to leave ${apartment?.name}? You will need an invite code to rejoin.`
      )
    ) {
      return;
    }

    setError("");
    try {
      const res = await apiPost(`/user/${user.id}/leave`, {});
      const updatedUser = res.user || {
        ...user,
        apartment_id: null,
        is_admin: false,
        rules_accepted: false,
      };
      saveSession(updatedUser, null);
    } catch (err) {
      setError(err.message);
    }
  };

  const isAway = Boolean(user?.is_out_of_town);

  return (
    <div className="fade-in">
      {/* Floating Toast Notification */}
      {toast && (
        <div className="toast-banner">
          <Sparkles size={16} />
          <span>{toast}</span>
        </div>
      )}

      {error && <p className="error-msg">{error}</p>}

      {/* =========================================================
          1. ROOMMATE PASSPORT HERO CARD (SPATIALLY SEPARATED)
         ========================================================= */}
      <div className="profile-hero-card">
        {/* Left: Identity + Inline Edit Trigger */}
        <div className="profile-identity">
          <div className="profile-avatar-xl">
            {user?.name?.charAt(0).toUpperCase() || "U"}
          </div>

          <div>
            <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", flexWrap: "wrap" }}>
              <h2 style={{ margin: 0 }}>{user?.name}</h2>

              <span className={user?.is_admin ? "badge badge-info" : "badge"}>
                {user?.is_admin ? (
                  <>
                    <ShieldCheck size={12} /> Apartment Admin
                  </>
                ) : (
                  "Roommate"
                )}
              </span>

              <button
                type="button"
                className={isEditingProfile ? "inline-edit-icon active" : "inline-edit-icon"}
                onClick={() => (isEditingProfile ? handleCancelEdit() : setIsEditingProfile(true))}
                title={isEditingProfile ? "Close editor" : "Edit name & email"}
                aria-label="Edit personal details"
              >
                {isEditingProfile ? <X size={16} /> : <Settings size={16} />}
              </button>
            </div>

            <p className="muted" style={{ margin: "0.25rem 0 0" }}>
              {user?.email} · Living at <strong>{apartment?.name}</strong>
            </p>
          </div>
        </div>

        {/* Right: Standalone Presence Toggle Switch */}
        <div className="presence-switch-group">
          <span className={!isAway ? "presence-label active-home" : "presence-label"}>
            At Home
          </span>

          <button
            type="button"
            role="switch"
            aria-checked={isAway}
            aria-label="Toggle Out of Town status"
            className={isAway ? "graphical-switch is-away" : "graphical-switch is-home"}
            onClick={handleToggleAway}
            disabled={togglingStatus}
          >
            <span className="switch-thumb">
              {isAway ? <Plane size={14} /> : <Home size={14} />}
            </span>
          </button>

          <span className={isAway ? "presence-label active-away" : "presence-label"}>
            Away
          </span>
        </div>
      </div>

      {/* =========================================================
          2. TOGGLEABLE PERSONAL DETAILS SECTION
         ========================================================= */}
      {isEditingProfile && (
        <section className="card card-accent-terracotta fade-in">
          <div className="card-header-row">
            <h3>
              <span className="icon-box icon-box-terracotta">
                <UserCircle size={17} />
              </span>
              Edit Personal Details
            </h3>
            <button type="button" className="link-btn" onClick={handleCancelEdit}>
              Cancel
            </button>
          </div>

          <form onSubmit={handleSaveProfile} className="composer-form">
            <div className="form-row">
              <div className="input-group" style={{ flex: 1, minWidth: "200px" }}>
                <label>Display Name</label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                />
              </div>

              <div className="input-group" style={{ flex: 1, minWidth: "220px" }}>
                <label>
                  <Mail size={13} style={{ verticalAlign: "-2px", marginRight: "4px" }} />
                  Email Address
                </label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                />
              </div>

              <div style={{ alignSelf: "flex-end" }}>
                <button type="submit" className="btn-with-icon" disabled={saving}>
                  <Save size={15} />
                  <span>{saving ? "Saving..." : "Save"}</span>
                </button>
              </div>
            </div>
          </form>
        </section>
      )}

      {/* =========================================================
          3. 4 MEANINGFUL RESIDENCY TILES
         ========================================================= */}
      <div className="profile-stats-grid">
        <div className="card hover-lift">
          <div className="stat-tile-top">
            <span className="icon-box icon-box-terracotta">
              <CalendarDays size={17} />
            </span>
            <span className="muted">Flat Tenure</span>
          </div>
          <div className="big-stat" style={{ fontSize: "1.35rem" }}>
            {tenure.duration}
          </div>
          <small className="muted">{tenure.joinedLabel}</small>
        </div>

        <div className="card hover-lift">
          <div className="stat-tile-top">
            <span className="icon-box icon-box-sage">
              <Euro size={17} />
            </span>
            <span className="muted">Monthly Room Share</span>
          </div>
          <div className="big-stat" style={{ fontSize: "1.35rem" }}>
            €{Number(user?.room_rent_share || 0).toFixed(2)}
          </div>
          <small className="muted">Due on the {apartment?.rent_due_day || 5}th</small>
        </div>

        <div className="card hover-lift">
          <div className="stat-tile-top">
            <span className="icon-box icon-box-amber">
              <Sparkles size={17} />
            </span>
            <span className="muted">Chore Score</span>
          </div>
          <div className="big-stat" style={{ fontSize: "1.35rem" }}>
            {user?.chore_points || 0} pts
          </div>
          <small className="muted">Current cycle contribution</small>
        </div>

        <div className="card hover-lift">
          <div className="stat-tile-top">
            <span className="icon-box icon-box-sage">
              <KeyRound size={17} />
            </span>
            <span className="muted">Flat Invite Code</span>
          </div>
          <div className="big-stat" style={{ fontSize: "1.2rem", letterSpacing: "0.04em" }}>
            {apartment?.invite_code}
          </div>
          <small className="muted">Share with new roommates</small>
        </div>
      </div>

      {/* =========================================================
          4. FULL-WIDTH HOUSE CHARTER SECTION (ALWAYS VISIBLE)
         ========================================================= */}
      <section className="card card-accent-sage hover-lift">
        <div className="card-header-row">
          <h3>
            <span className="icon-box icon-box-sage">
              <ScrollText size={17} />
            </span>
            House Charter & Living Agreement
          </h3>
          <span className="badge badge-info">Agreed & Active ✓</span>
        </div>

        <p className="muted" style={{ marginBottom: "0.85rem" }}>
          Shared ground rules for <strong>{apartment?.name}</strong>. All roommates agree to these guidelines upon joining.
        </p>

        <div className="charter-full-box">
          {apartment?.rules_text || "No custom rules set."}
        </div>
      </section>

      {/* =========================================================
          5. BOTTOM MEMBERSHIP FOOTER STRIP (ISOLATED LEAVE ACTION)
         ========================================================= */}
      <div className="profile-danger-footer">
        <button
          type="button"
          className="leave-flat-btn"
          onClick={handleLeaveApartment}
        >
          <LogOut size={14} />
          <span>Leave Apartment</span>
        </button>
      </div>
    </div>
  );
}