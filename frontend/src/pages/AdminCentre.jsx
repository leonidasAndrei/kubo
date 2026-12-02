import { useState } from "react";
import { apiPost, apiPatch } from "../api/client";
import { useAuth } from "../context/AuthContext";

export default function AdminCentre() {
  const { user, apartment, saveSession } = useAuth();
  const [rulesText, setRulesText] = useState(apartment?.rules_text || "");
  const [requireReaccept, setRequireReaccept] = useState(false);
  const [targetUserId, setTargetUserId] = useState("");
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState("");

  const otherMembers = (apartment?.members || []).filter((m) => m.id !== user.id);

  const handleRegenerateCode = async () => {
    setError("");
    setFeedback("");
    try {
      const res = await apiPost(`/admin/${apartment.id}/regenerate-code`, {
        admin_id: user.id,
      });
      saveSession(user, res.apartment);
      setFeedback("New invite code generated.");
    } catch (err) {
      setError(err.message);
    }
  };

  const handleUpdateRules = async (e) => {
    e.preventDefault();
    setError("");
    setFeedback("");
    try {
      const res = await apiPatch(`/admin/${apartment.id}/rules`, {
        admin_id: user.id,
        rules_text: rulesText,
        require_reaccept: requireReaccept,
      });
      saveSession(user, res.apartment);
      setFeedback("House rules updated.");
    } catch (err) {
      setError(err.message);
    }
  };

  const handleTransferAdmin = async (e) => {
    e.preventDefault();
    if (!targetUserId) return;
    if (!window.confirm("Transfer Admin rights? You will become a regular member.")) return;

    setError("");
    setFeedback("");
    try {
      const res = await apiPost(`/admin/${apartment.id}/transfer`, {
        admin_id: user.id,
        target_user_id: Number(targetUserId),
      });
      saveSession(res.user, res.apartment);
    } catch (err) {
      setError(err.message);
    }
  };

  const handleCloseApartment = async () => {
    if (!window.confirm("Close this apartment? No new members will be able to join.")) return;
    setError("");
    setFeedback("");
    try {
      const res = await apiPost(`/admin/${apartment.id}/close`, {
        admin_id: user.id,
      });
      saveSession(user, res.apartment);
      setFeedback("Apartment has been closed.");
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <div>
      <h2>Admin Control Centre</h2>
      {error && <p className="error-msg">{error}</p>}
      {feedback && <p className="badge badge-info">{feedback}</p>}

      {/* 1. Invite System */}
      <div className="card">
        <h3>Invite System</h3>
        <p>
          Share this code with new roommates: <strong><code>{apartment.invite_code}</code></strong>
        </p>
        <button type="button" onClick={handleRegenerateCode}>
          Regenerate Invite Code
        </button>
      </div>

      {/* 2. Rules & Acknowledgements */}
      <div className="card">
        <h3>House Rules & Acknowledgements</h3>
        <form onSubmit={handleUpdateRules} className="composer-form">
          <textarea
            rows="4"
            value={rulesText}
            onChange={(e) => setRulesText(e.target.value)}
            required
          />
          <label>
            <input
              type="checkbox"
              checked={requireReaccept}
              onChange={(e) => setRequireReaccept(e.target.checked)}
            />{" "}
            Require all members to re-accept updated rules
          </label>
          <button type="submit">Save Rules</button>
        </form>

        <h4 style={{ marginTop: "1rem" }}>Member Acknowledgements</h4>
        <ul className="memo-list">
          {apartment.members?.map((m) => (
            <li key={m.id} className="memo-item">
              <span>
                {m.name} {m.is_admin && "(Admin)"} {m.is_out_of_town && "· Out of Town"}
              </span>
              <span className={m.rules_accepted ? "badge badge-info" : "badge badge-warn"}>
                {m.rules_accepted ? "Accepted" : "Pending"}
              </span>
            </li>
          ))}
        </ul>
      </div>

      {/* 3. Admin Transfer */}
      <div className="card">
        <h3>Transfer Admin Role</h3>
        {otherMembers.length === 0 ? (
          <p className="muted">No other roommates in the apartment to transfer to.</p>
        ) : (
          <form onSubmit={handleTransferAdmin} className="form-row">
            <select
              value={targetUserId}
              onChange={(e) => setTargetUserId(e.target.value)}
              required
            >
              <option value="">Select roommate...</option>
              {otherMembers.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name} ({m.email})
                </option>
              ))}
            </select>
            <button type="submit">Transfer Admin</button>
          </form>
        )}
      </div>

      {/* 4. Close Apartment */}
      <div className="card">
        <h3>Close Apartment</h3>
        <p>
          Status: <strong>{apartment.is_closed ? "Closed / Archived" : "Open"}</strong>
        </p>
        {!apartment.is_closed && (
          <button type="button" onClick={handleCloseApartment}>
            Close Apartment
          </button>
        )}
      </div>
    </div>
  );
}