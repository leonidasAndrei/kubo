import { useEffect, useState } from "react";
import { Navigate } from "react-router-dom";
import {
  ShieldCheck,
  Users,
  KeyRound,
  Copy,
  Check,
  SlidersHorizontal,
  UserCheck,
  Building2,
  Euro,
  Save,
  ScrollText,
  Lock,
  Unlock,
  UserMinus,
  Crown,
  Sparkles,
  Home,
} from "lucide-react";
import { apiGet, apiPatch, apiPost, apiDelete } from "../api/client";
import { useAuth } from "../context/AuthContext";

export default function AdminCentre() {
  const { user, apartment, saveSession } = useAuth();

  // Guard: non-admins cannot access Admin Centre
  if (!user?.is_admin) {
    return <Navigate to="/" replace />;
  }

  const currentMonth = new Date().toISOString().slice(0, 7);

  // General Apartment Settings
  const [aptName, setAptName] = useState(apartment?.name || "");
  const [maxMembers, setMaxMembers] = useState(apartment?.max_members || 4);
  const [rulesText, setRulesText] = useState(apartment?.rules_text || "");
  const [isClosed, setIsClosed] = useState(Boolean(apartment?.is_closed));
  const [closeReason, setCloseReason] = useState(apartment?.close_reason || "");

  // Rent Settings & Room Shares (Moved from RentTracker)
  const [rentMode, setRentMode] = useState(apartment?.rent_payment_mode || "single_collector");
  const [collectorId, setCollectorId] = useState(apartment?.rent_collector_id || "");
  const [dueDay, setDueDay] = useState(apartment?.rent_due_day || 5);
  const [shares, setShares] = useState({});

  const [copiedCode, setCopiedCode] = useState(false);
  const [loadingRent, setLoadingRent] = useState(true);
  const [savingApt, setSavingApt] = useState(false);
  const [savingRent, setSavingRent] = useState(false);
  const [error, setError] = useState("");
  const [toast, setToast] = useState("");

  const showToast = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(""), 3500);
  };

  // Load current month rent shares so Admin can edit them here
  const loadRentConfig = async () => {
    try {
      const data = await apiGet(`/rent/${apartment.id}?month=${currentMonth}`);
      setRentMode(data.rent_payment_mode);
      setCollectorId(data.rent_collector_id || "");
      setDueDay(data.rent_due_day || 5);

      const map = {};
      data.payments.forEach((p) => {
        map[p.user_id] = p.amount_due;
      });
      setShares(map);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoadingRent(false);
    }
  };

  useEffect(() => {
    if (apartment?.id) {
      setAptName(apartment.name || "");
      setMaxMembers(apartment.max_members || 4);
      setRulesText(apartment.rules_text || "");
      setIsClosed(Boolean(apartment.is_closed));
      setCloseReason(apartment.close_reason || "");
      loadRentConfig();
    }
  }, [apartment?.id]);

  const handleCopyInvite = () => {
    if (!apartment?.invite_code) return;
    navigator.clipboard?.writeText(apartment.invite_code);
    setCopiedCode(true);
    showToast(`Copied invite code: ${apartment.invite_code}`);
    setTimeout(() => setCopiedCode(false), 2500);
  };

  // --- SAVE RENT MODE & ROOM SHARES ---
  const handleEqualizeShares = () => {
    const members = apartment?.members || [];
    if (!members.length) return;
    const currentTotal = Object.values(shares).reduce(
      (sum, val) => sum + (Number(val) || 0),
      0
    );
    const totalToSplit = currentTotal > 0 ? currentTotal : 1200;
    const base = Math.floor((totalToSplit / members.length) * 100) / 100;
    const remainder = Number((totalToSplit - base * members.length).toFixed(2));

    const next = {};
    members.forEach((m, idx) => {
      next[m.id] = Number((base + (idx === 0 ? remainder : 0)).toFixed(2));
    });
    setShares(next);
  };

  const handleSaveRentConfig = async (e) => {
    e.preventDefault();
    setSavingRent(true);
    setError("");
    try {
      const shareList = Object.entries(shares).map(([uid, amount]) => ({
        user_id: Number(uid),
        room_rent_share: Number(amount),
        amount: Number(amount),
      }));

      const res = await apiPatch(`/rent/${apartment.id}/config`, {
        admin_id: user.id,
        rent_payment_mode: rentMode,
        rent_collector_id: rentMode === "single_collector" ? Number(collectorId) || null : null,
        rent_due_day: Number(dueDay),
        month: currentMonth,
        shares: shareList,
      });

      const updatedMembers = (apartment.members || []).map((m) =>
        shares[m.id] !== undefined
          ? { ...m, room_rent_share: Number(shares[m.id]) }
          : m
      );

      const updatedUser =
        shares[user.id] !== undefined
          ? { ...user, room_rent_share: Number(shares[user.id]) }
          : user;

      saveSession(updatedUser, {
        ...apartment,
        ...(res.apartment || {}),
        members: updatedMembers,
      });

      await loadRentConfig();
      showToast("Rent mode & room shares saved!");
    } catch (err) {
      setError(err.message);
    } finally {
      setSavingRent(false);
    }
  };

  // --- SAVE APARTMENT SETTINGS & CHARTER ---
  const handleSaveApartmentSettings = async (e) => {
    e.preventDefault();
    setSavingApt(true);
    setError("");
    try {
      const res = await apiPatch(`/admin/${apartment.id}/details`, {
        admin_id: user.id,
        name: aptName,
        max_members: Number(maxMembers),
        rules_text: rulesText,
        is_closed: isClosed,
        close_reason: isClosed ? closeReason || "Paused by Admin" : null,
      });

      saveSession(user, res.apartment);
      showToast("Apartment settings & house rules updated!");
    } catch (err) {
      setError(err.message);
    } finally {
      setSavingApt(false);
    }
  };

  // --- TRANSFER ADMIN OR REMOVE MEMBER ---
  const handleTransferAdmin = async (member) => {
    if (
      !window.confirm(
        `Transfer Apartment Admin rights to ${member.name}? You will become a regular roommate.`
      )
    ) {
      return;
    }

    setError("");
    try {
      const res = await apiPost(`/admin/${apartment.id}/transfer`, {
        admin_id: user.id,
        target_user_id: member.id,
      });
      saveSession(
        res.user || { ...user, is_admin: false },
        res.apartment || apartment
      );
    } catch (err) {
      setError(err.message);
    }
  };

  const handleRemoveMember = async (member) => {
    if (
      !window.confirm(
        `Remove ${member.name} from ${apartment.name}? They will lose access to the apartment.`
      )
    ) {
      return;
    }

    setError("");
    try {
      const res = await apiDelete(
        `/admin/${apartment.id}/members/${member.id}?admin_id=${user.id}`
      );
      saveSession(user, res.apartment);
      showToast(`Removed ${member.name} from the apartment.`);
    } catch (err) {
      setError(err.message);
    }
  };

  const members = apartment?.members || [];
  const capacityPct = Math.min(
    100,
    Math.round((members.length / Math.max(1, Number(maxMembers))) * 100)
  );
  const configuredRentTotal = Object.values(shares).reduce(
    (sum, v) => sum + (Number(v) || 0),
    0
  );

  return (
    <div className="fade-in">
      {/* Floating Toast Notification */}
      {toast && (
        <div className="toast-banner">
          <Sparkles size={16} />
          <span>{toast}</span>
        </div>
      )}

      {/* PAGE HEADER */}
      <div className="page-header-flex">
        <div>
          <h2 style={{ marginBottom: "0.2rem" }}>Admin Control Centre</h2>
          <p className="muted" style={{ margin: 0 }}>
            Manage room rent pricing, apartment capacity, roommate roles, and house charter.
          </p>
        </div>

        <span className={apartment?.is_closed ? "badge badge-warn" : "badge badge-info"}>
          <ShieldCheck size={13} />{" "}
          {apartment?.is_closed ? "Status: Closed" : "Status: Active"}
        </span>
      </div>

      {error && <p className="error-msg">{error}</p>}

      {/* =========================================================
          1. TOP KPI ROW: CAPACITY METER & INVITE CODE CARD
         ========================================================= */}
      <div className="board-grid">
        {/* Occupancy & Capacity Card */}
        <section className="card card-accent-sage hover-lift">
          <div className="card-header-row">
            <h3>
              <span className="icon-box icon-box-sage">
                <Users size={17} />
              </span>
              Occupancy & Capacity
            </h3>
            <span className="badge badge-info">
              {members.length} / {maxMembers} Spots Filled
            </span>
          </div>

          <div className="bar-track" style={{ height: "12px", margin: "0.65rem 0" }}>
            <div
              className="bar-fill"
              style={{
                width: `${capacityPct}%`,
                background: members.length >= maxMembers ? "#C85A32" : "#3F6E58",
              }}
            />
          </div>

          <p className="muted" style={{ margin: 0 }}>
            {members.length >= maxMembers
              ? "Apartment is at full capacity. Increase max roommates below to invite more."
              : `${maxMembers - members.length} spot(s) available for new roommates.`}
          </p>
        </section>

        {/* Invite Code Card with Copy Button */}
        <section className="card card-accent-terracotta hover-lift">
          <div className="card-header-row">
            <h3>
              <span className="icon-box icon-box-terracotta">
                <KeyRound size={17} />
              </span>
              Roommate Invite Code
            </h3>
          </div>

          <div className="invite-copy-box">
            <span className="invite-code-display">{apartment?.invite_code}</span>
            <button
              type="button"
              className={copiedCode ? "done-btn completed" : "archive-btn btn-with-icon"}
              onClick={handleCopyInvite}
            >
              {copiedCode ? (
                <>
                  <Check size={15} />
                  <span>Copied!</span>
                </>
              ) : (
                <>
                  <Copy size={15} />
                  <span>Copy Code</span>
                </>
              )}
            </button>
          </div>
        </section>
      </div>

      {/* =========================================================
          2. PAYMENT MODE & ROOM RENT SHARES (MOVED FROM RENT TRACKER)
         ========================================================= */}
      <section className="card card-accent-terracotta hover-lift">
        <div className="card-header-row">
          <h3>
            <span className="icon-box icon-box-terracotta">
              <SlidersHorizontal size={17} />
            </span>
            Payment Mode & Room Rent Shares
          </h3>
          <button
            type="button"
            className="archive-btn"
            onClick={handleEqualizeShares}
            title="Split total rent equally across all roommates"
          >
            Split Equally
          </button>
        </div>

        {loadingRent ? (
          <p className="muted">Loading room shares...</p>
        ) : (
          <form onSubmit={handleSaveRentConfig} className="composer-form">
            {/* Segmented Mode Picker */}
            <div className="segmented-tabs" style={{ maxWidth: "460px", marginBottom: "0.25rem" }}>
              <button
                type="button"
                className={rentMode === "single_collector" ? "seg-tab active" : "seg-tab"}
                onClick={() => setRentMode("single_collector")}
              >
                <span className="btn-with-icon">
                  <UserCheck size={15} /> Single Collector
                </span>
              </button>
              <button
                type="button"
                className={rentMode === "direct_payment" ? "seg-tab active" : "seg-tab"}
                onClick={() => setRentMode("direct_payment")}
              >
                <span className="btn-with-icon">
                  <Building2 size={15} /> Direct to Landlord
                </span>
              </button>
            </div>

            <div className="form-row">
              {rentMode === "single_collector" && (
                <div>
                  <label>
                    <small>
                      <strong>Designated Collector: </strong>
                    </small>
                  </label>
                  <select
                    value={collectorId}
                    onChange={(e) => setCollectorId(e.target.value)}
                    required
                  >
                    <option value="">Select roommate...</option>
                    {members.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.name}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div>
                <label>
                  <small>
                    <strong>Monthly Due Day (1–31): </strong>
                  </small>
                </label>
                <input
                  type="number"
                  min="1"
                  max="31"
                  value={dueDay}
                  onChange={(e) => setDueDay(e.target.value)}
                  style={{ width: "80px" }}
                  required
                />
              </div>
            </div>

            {/* Room Share Inputs Grid */}
            <div className="shares-edit-grid">
              {members.map((m) => (
                <div key={m.id} className="share-input-card">
                  <label>
                    <strong>{m.name}</strong>
                  </label>
                  <div className="euro-input-wrap">
                    <Euro size={14} className="muted" />
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      value={shares[m.id] ?? ""}
                      onChange={(e) =>
                        setShares({ ...shares, [m.id]: e.target.value })
                      }
                      required
                    />
                  </div>
                </div>
              ))}
            </div>

            <div
              className="form-row"
              style={{ justifyContent: "space-between", marginTop: "0.4rem" }}
            >
              <span className="muted">
                Configured Monthly Total:{" "}
                <strong style={{ color: "var(--text-main)" }}>
                  €{configuredRentTotal.toFixed(2)}
                </strong>
              </span>

              <button type="submit" className="btn-with-icon" disabled={savingRent}>
                <Save size={15} />
                <span>{savingRent ? "Saving..." : "Save Rent Settings"}</span>
              </button>
            </div>
          </form>
        )}
      </section>

      {/* =========================================================
          3. ROOMMATE ROSTER & ROLE MANAGEMENT
         ========================================================= */}
      <section className="card card-accent-sage hover-lift">
        <div className="card-header-row">
          <h3>
            <span className="icon-box icon-box-sage">
              <Users size={17} />
            </span>
            Roommate Roster & Permissions
          </h3>
          <span className="muted">{members.length} active member(s)</span>
        </div>

        <ul className="memo-list">
          {members.map((m) => (
            <li key={m.id} className="memo-item" style={{ alignItems: "center" }}>
              <div style={{ display: "flex", alignItems: "center", gap: "0.75rem" }}>
                <div
                  className="avatar-circle"
                  style={{ background: m.is_admin ? "var(--primary)" : "var(--sage)" }}
                >
                  {m.name?.charAt(0).toUpperCase()}
                </div>
                <div>
                  <div style={{ display: "flex", alignItems: "center", gap: "0.45rem", flexWrap: "wrap" }}>
                    <strong>{m.name}</strong>
                    {m.is_admin && (
                      <span className="badge badge-info">
                        <Crown size={11} /> Admin
                      </span>
                    )}
                    {!m.rules_accepted && (
                      <span className="badge badge-warn">Pending Rules Gate</span>
                    )}
                  </div>
                  <small className="muted">{m.email}</small>
                </div>
              </div>

              {!m.is_admin && (
                <div className="item-actions">
                  <button
                    type="button"
                    className="archive-btn btn-with-icon"
                    onClick={() => handleTransferAdmin(m)}
                    title="Make this roommate the Apartment Admin"
                  >
                    <Crown size={13} />
                    <span>Make Admin</span>
                  </button>
                  <button
                    type="button"
                    className="leave-flat-btn"
                    style={{ padding: "0.32rem 0.65rem", fontSize: "0.78rem" }}
                    onClick={() => handleRemoveMember(m)}
                    title="Remove from apartment"
                  >
                    <UserMinus size={13} />
                    <span>Remove</span>
                  </button>
                </div>
              )}
            </li>
          ))}
        </ul>
      </section>

      {/* =========================================================
          4. APARTMENT GENERAL SETTINGS, HOUSE CHARTER & STATUS
         ========================================================= */}
      <section className="card hover-lift">
        <div className="card-header-row">
          <h3>
            <span className="icon-box icon-box-terracotta">
              <Home size={17} />
            </span>
            Apartment Profile, House Charter & Status
          </h3>
        </div>

        <form onSubmit={handleSaveApartmentSettings} className="auth-stack">
          <div className="form-row">
            <div className="input-group" style={{ flex: 2, minWidth: "220px" }}>
              <label>Apartment Name / Address</label>
              <input
                type="text"
                value={aptName}
                onChange={(e) => setAptName(e.target.value)}
                required
              />
            </div>

            <div className="input-group" style={{ flex: 1, minWidth: "150px" }}>
              <label>Max Roommates Cap</label>
              <input
                type="number"
                min={Math.max(1, members.length)}
                max="20"
                value={maxMembers}
                onChange={(e) => setMaxMembers(e.target.value)}
                required
              />
            </div>
          </div>

          <div className="input-group">
            <label>
              <ScrollText size={13} style={{ verticalAlign: "-2px", marginRight: "4px" }} />
              House Charter Rules
            </label>
            <textarea
              rows="4"
              value={rulesText}
              onChange={(e) => setRulesText(e.target.value)}
              required
            />
          </div>

          {/* Close / Pause Apartment Toggle Box */}
          <div className="admin-slacker-box">
            <label className="switch-row">
              <input
                type="checkbox"
                checked={isClosed}
                onChange={(e) => setIsClosed(e.target.checked)}
              />
              <span>
                {isClosed ? (
                  <Lock size={14} style={{ verticalAlign: "-2px", marginRight: "5px" }} />
                ) : (
                  <Unlock size={14} style={{ verticalAlign: "-2px", marginRight: "5px" }} />
                )}
                <strong>Mark Apartment as Closed</strong>
              </span>
            </label>

            {isClosed && (
              <div className="input-group" style={{ marginTop: "0.6rem" }}>
                <label>Closure Reason (shown to roommates)</label>
                <input
                  type="text"
                  placeholder="e.g. Lease ended / Summer break"
                  value={closeReason}
                  onChange={(e) => setCloseReason(e.target.value)}
                  required
                />
              </div>
            )}
          </div>

          <div style={{ display: "flex", justifyContent: "flex-end" }}>
            <button type="submit" className="btn-with-icon" disabled={savingApt}>
              <Save size={15} />
              <span>{savingApt ? "Saving..." : "Save Apartment Settings"}</span>
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}