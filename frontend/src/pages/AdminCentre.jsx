import { useState } from "react";
import { apiPost, apiPatch } from "../api/client";
import { useAuth } from "../context/AuthContext";

export default function AdminCentre() {
  const { user, apartment, saveSession } = useAuth();
  const [rulesText, setRulesText] = useState(apartment?.rules_text || "");
  const [requireReaccept, setRequireReaccept] = useState(false);
  const [targetUserId, setTargetUserId] = useState("");
  const [closeReason, setCloseReason] = useState(apartment?.close_reason || "");
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState("");

  const [maxMembers, setMaxMembers] = useState(apartment?.max_members || 4);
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

  const handleCloseApartment = async (e) => {
    e.preventDefault();
    setError("");
    setFeedback("");
    try {
      const res = await apiPatch(`/admin/${apartment.id}/status`, {
        admin_id: user.id,
        is_closed: true,
        reason: closeReason,
      });
      saveSession(user, res.apartment);
      setFeedback("Apartment status set to Closed.");
    } catch (err) {
      setError(err.message);
    }
  };

  const handleReopenApartment = async () => {
    setError("");
    setFeedback("");
    try {
      const res = await apiPatch(`/admin/${apartment.id}/status`, {
        admin_id: user.id,
        is_closed: false,
      });
      setCloseReason("");
      saveSession(user, res.apartment);
      setFeedback("Apartment reopened.");
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <div>
      <h2>Admin Control Centre</h2>
      {error && <p className="error-msg">{error}</p>}
      {feedback && <p className="badge badge-info">{feedback}</p>}

      {/* Invite System */}
      <div className="card">
        <h3>
          Invite System ({apartment.members?.length || 0} / {apartment.max_members} Members)
        </h3>

        {(apartment.members?.length || 0) >= apartment.max_members ? (
          <p className="badge badge-warn">
            Apartment is full — invites are disabled until a member leaves or capacity increases.
          </p>
        ) : (
          <>
            <p>
              Share this code with new roommates:{" "}
              <strong><code>{apartment.invite_code}</code></strong>
            </p>
            <button type="button" onClick={handleRegenerateCode}>
              Regenerate Invite Code
            </button>
          </>
        )}

        <form
          onSubmit={async (e) => {
            e.preventDefault();
            setError("");
            setFeedback("");
            try {
              const res = await apiPatch(`/admin/${apartment.id}/capacity`, {
                admin_id: user.id,
                max_members: Number(maxMembers),
              });
              saveSession(user, res.apartment);
              setFeedback("Member limit updated.");
            } catch (err) {
              setError(err.message);
            }
          }}
          className="form-row"
          style={{ marginTop: "0.75rem" }}
        >
          <label>Max Members:</label>
          <input
            type="number"
            min={apartment.members?.length || 1}
            max="20"
            value={maxMembers}
            onChange={(e) => setMaxMembers(e.target.value)}
            style={{ width: "80px" }}
          />
          <button type="submit">Update Limit</button>
        </form>
      </div>

      {/* Admin Transfer */}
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

      {/* 4. Apartment Status  */}
      <div className="card">
        <h3>Apartment Status</h3>
        <p>
          Current Status:{" "}
          <span className={apartment.is_closed ? "badge badge-warn" : "badge badge-info"}>
            {apartment.is_closed ? "Closed" : "Open"}
          </span>
        </p>

        {apartment.is_closed ? (
          <div>
            <p>
              <strong>Reason:</strong> {apartment.close_reason}
            </p>
            <form onSubmit={handleCloseApartment} className="form-row" style={{ marginBottom: "0.75rem" }}>
              <input
                type="text"
                placeholder="Update close reason..."
                value={closeReason}
                onChange={(e) => setCloseReason(e.target.value)}
                required
              />
              <button type="submit">Update Reason</button>
            </form>
            <button type="button" onClick={handleReopenApartment}>
              Reopen Apartment
            </button>
          </div>
        ) : (
          <form onSubmit={handleCloseApartment} className="form-row">
            <input
              type="text"
              placeholder="Reason for closing (e.g. Summer break, Apartment full)"
              value={closeReason}
              onChange={(e) => setCloseReason(e.target.value)}
              required
            />
            <button type="submit">Close Apartment</button>
          </form>
        )}
      </div>
    </div>
  );
}