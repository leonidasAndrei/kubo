import { useEffect, useState } from "react";
import { apiGet, apiPatch } from "../api/client";
import { useAuth } from "../context/AuthContext";

export default function RentTracker() {
  const { user, apartment, saveSession } = useAuth();

  // Default to current YYYY-MM (e.g., "2026-12")
  const [month, setMonth] = useState(() => new Date().toISOString().slice(0, 7));
  const [rentData, setRentData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState("");

  // Admin config state
  const [mode, setMode] = useState("single_collector");
  const [collectorId, setCollectorId] = useState("");
  const [dueDay, setDueDay] = useState(5);
  const [shares, setShares] = useState({});

  const fetchRent = async (selectedMonth) => {
    setLoading(true);
    setError("");
    try {
      const data = await apiGet(`/rent/${apartment.id}?month=${selectedMonth}`);
      setRentData(data);
      setMode(data.rent_payment_mode);
      setCollectorId(data.rent_collector_id || "");
      setDueDay(data.rent_due_day || 5);

      const initialShares = {};
      data.payments.forEach((p) => {
        initialShares[p.user_id] = p.amount_due;
      });
      setShares(initialShares);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (apartment?.id) fetchRent(month);
  }, [apartment?.id, month]);

  const handleTogglePaid = async (paymentId) => {
    setError("");
    try {
      const updated = await apiPatch(`/rent/payment/${paymentId}/toggle`);
      const updatedPayments = rentData.payments.map((p) =>
        p.id === paymentId ? updated : p
      );
      const totalPaid = updatedPayments
        .filter((p) => p.is_paid)
        .reduce((sum, p) => sum + p.amount_due, 0);

      setRentData({
        ...rentData,
        total_paid: totalPaid,
        payments: updatedPayments,
      });
    } catch (err) {
      setError(err.message);
    }
  };

  const handleSaveConfig = async (e) => {
    e.preventDefault();
    setError("");
    setFeedback("");
    try {
      const shareList = Object.entries(shares).map(([uid, amount]) => ({
        user_id: Number(uid),
        amount: Number(amount),
      }));

      const res = await apiPatch(`/rent/${apartment.id}/config`, {
        admin_id: user.id,
        rent_payment_mode: mode,
        rent_collector_id: mode === "single_collector" ? Number(collectorId) || null : null,
        rent_due_day: Number(dueDay),
        month,
        shares: shareList,
      });

      // Keep local user's room_rent_share synced if theirs changed
      if (shares[user.id] !== undefined) {
        saveSession(
          { ...user, room_rent_share: Number(shares[user.id]) },
          { ...apartment, ...res.apartment }
        );
      }

      setFeedback("Rent configuration & room shares saved.");
      fetchRent(month);
    } catch (err) {
      setError(err.message);
    }
  };

  if (loading && !rentData) return <p>Loading Rent Tracker...</p>;

  const canTogglePayment = (payment) =>
    user.is_admin ||
    payment.user_id === user.id ||
    (rentData?.rent_payment_mode === "single_collector" &&
      rentData?.rent_collector_id === user.id);

  return (
    <div>
      <h2>Rent Tracker</h2>
      {error && <p className="error-msg">{error}</p>}
      {feedback && <p className="badge badge-info">{feedback}</p>}

      {/* Month Picker & Summary */}
      <div className="card">
        <div className="form-row" style={{ justifyContent: "space-between", alignItems: "center" }}>
          <div>
            <label><strong>Billing Month: </strong></label>
            <input
              type="month"
              value={month}
              onChange={(e) => setMonth(e.target.value)}
            />
          </div>

          <div>
            <strong>Collected: </strong>
            €{rentData?.total_paid.toFixed(2)} / €{rentData?.total_rent.toFixed(2)}
          </div>
        </div>

        <p style={{ marginTop: "0.75rem" }}>
          <strong>Payment Mode: </strong>
          {rentData?.rent_payment_mode === "single_collector" ? (
            <>
              Single Collector (Send share to{" "}
              <strong>{rentData?.rent_collector_name || "Unassigned"}</strong> by the{" "}
              <strong>{rentData?.rent_due_day}th</strong>)
            </>
          ) : (
            <>
              Direct Payment to Landlord (Due by the{" "}
              <strong>{rentData?.rent_due_day}th</strong>)
            </>
          )}
        </p>
      </div>

      {/* Roommate Rent Checklist */}
      <div className="card">
        <h3>Monthly Roommate Shares ({month})</h3>
        <ul className="memo-list">
          {rentData?.payments.map((p) => (
            <li key={p.id} className="memo-item">
              <div>
                <strong>{p.user_name}</strong> — €{p.amount_due.toFixed(2)}
                {p.is_paid && p.paid_at && (
                  <small className="muted">
                    {" "}· Paid on {new Date(p.paid_at).toLocaleDateString()}
                  </small>
                )}
              </div>

              <div className="item-actions">
                <span className={p.is_paid ? "badge badge-info" : "badge badge-warn"}>
                  {p.is_paid ? "Paid" : "Unpaid"}
                </span>

                {canTogglePayment(p) && (
                  <button
                    type="button"
                    className="archive-btn"
                    onClick={() => handleTogglePaid(p.id)}
                  >
                    {p.is_paid ? "Mark Unpaid" : "Mark Paid"}
                  </button>
                )}
              </div>
            </li>
          ))}
        </ul>
      </div>

      {/* Admin Configuration Panel */}
      {user.is_admin && (
        <div className="card">
          <h3>Admin: Rent Mode & Unequal Room Shares</h3>
          <form onSubmit={handleSaveConfig} className="composer-form">
            <div className="form-row">
              <div>
                <label>Payment Mode: </label>
                <select value={mode} onChange={(e) => setMode(e.target.value)}>
                  <option value="single_collector">Single Collector</option>
                  <option value="direct_payment">Direct Payment to Landlord</option>
                </select>
              </div>

              {mode === "single_collector" && (
                <div>
                  <label>Collector: </label>
                  <select
                    value={collectorId}
                    onChange={(e) => setCollectorId(e.target.value)}
                    required
                  >
                    <option value="">Select collector...</option>
                    {rentData?.payments.map((p) => (
                      <option key={p.user_id} value={p.user_id}>
                        {p.user_name}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div>
                <label>Due Day (1–31): </label>
                <input
                  type="number"
                  min="1"
                  max="31"
                  value={dueDay}
                  onChange={(e) => setDueDay(e.target.value)}
                  style={{ width: "75px" }}
                  required
                />
              </div>
            </div>

            <h4>Monthly Room Shares (€)</h4>
            {rentData?.payments.map((p) => (
              <div key={p.user_id} className="form-row" style={{ alignItems: "center" }}>
                <label style={{ width: "140px" }}>{p.user_name}:</label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={shares[p.user_id] ?? ""}
                  onChange={(e) =>
                    setShares({ ...shares, [p.user_id]: e.target.value })
                  }
                  required
                />
              </div>
            ))}

            <button type="submit">Save Rent Settings</button>
          </form>
        </div>
      )}
    </div>
  );
}