import { useEffect, useState } from "react";
import { apiGet, apiPost, apiDelete } from "../api/client";
import { useAuth } from "../context/AuthContext";

export default function Treasury() {
  const { user, apartment } = useAuth();
  const [treasury, setTreasury] = useState({
    slacker_tax_enabled: false,
    balances: [],
    simplified_debts: [],
    expenses: [],
    settlements: [],
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState("");

  // New expense form state
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState("Utilities");
  const [totalAmount, setTotalAmount] = useState("");
  const [paidById, setPaidById] = useState(user?.id || "");
  const [splitType, setSplitType] = useState("equal");
  const [customShares, setCustomShares] = useState({});

  const fetchTreasury = async () => {
    try {
      const data = await apiGet(`/treasury/${apartment.id}`);
      setTreasury(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (apartment?.id) {
      fetchTreasury();
      if (!paidById && user?.id) setPaidById(user.id);
    }
  }, [apartment?.id]);

  const handleAddExpense = async (e) => {
    e.preventDefault();
    setError("");
    setFeedback("");

    try {
      const payload = {
        apartment_id: apartment.id,
        paid_by_id: Number(paidById),
        title,
        category,
        total_amount: Number(totalAmount),
        split_type: splitType,
      };

      if (splitType === "custom") {
        payload.custom_shares = Object.entries(customShares).map(([uid, amt]) => ({
          user_id: Number(uid),
          amount: Number(amt || 0),
        }));
      }

      await apiPost("/treasury/expense", payload);
      setTitle("");
      setTotalAmount("");
      setCustomShares({});
      setFeedback("Expense logged and split!");
      fetchTreasury();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleDeleteExpense = async (expenseId) => {
    setError("");
    try {
      await apiDelete(`/treasury/expense/${expenseId}`);
      fetchTreasury();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleSettleDebt = async (debt) => {
    if (
      !window.confirm(
        `Record transfer of €${debt.amount.toFixed(2)} from ${debt.from_user_name} to ${debt.to_user_name}?`
      )
    ) {
      return;
    }

    setError("");
    setFeedback("");
    try {
      await apiPost("/treasury/settle", {
        apartment_id: apartment.id,
        from_user_id: debt.from_user_id,
        to_user_id: debt.to_user_id,
        amount: debt.amount,
        note: "Settled via Kubo Treasury",
      });
      setFeedback(
        `Recorded €${debt.amount.toFixed(2)} payment from ${debt.from_user_name} to ${debt.to_user_name}.`
      );
      fetchTreasury();
    } catch (err) {
      setError(err.message);
    }
  };

  const splitLabel = (type) => {
    if (type === "present_only") return "Present Only";
    if (type === "custom") return "Custom Split";
    return "Equal Split";
  };

  if (loading) return <p>Loading Treasury...</p>;

  return (
    <div>
      <h2>Apartment Treasury</h2>
      {error && <p className="error-msg">{error}</p>}
      {feedback && <p className="badge badge-info">{feedback}</p>}

      {/* 1. Log New Shared Expense */}
      <form onSubmit={handleAddExpense} className="card composer-form">
        <h3>Log Shared Expense</h3>
        <div className="form-row">
          <select value={category} onChange={(e) => setCategory(e.target.value)}>
            <option value="Utilities">Utilities (Enel / Hera)</option>
            <option value="Internet">Internet / Wi-Fi</option>
            <option value="TARI">TARI / Waste Tax</option>
            <option value="Groceries">Groceries & Supplies</option>
            <option value="General">Other</option>
          </select>

          <input
            type="text"
            placeholder="Description (e.g. Enel Electricity Bill)"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            required
          />

          <input
            type="number"
            step="0.01"
            min="0.01"
            placeholder="Total (€)"
            value={totalAmount}
            onChange={(e) => setTotalAmount(e.target.value)}
            style={{ width: "110px" }}
            required
          />
        </div>

        <div className="form-row">
          <div>
            <label>Paid by: </label>
            <select
              value={paidById}
              onChange={(e) => setPaidById(e.target.value)}
              required
            >
              {apartment.members?.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label>Split mode: </label>
            <select value={splitType} onChange={(e) => setSplitType(e.target.value)}>
              <option value="equal">Equal (All roommates)</option>
              <option value="present_only">Present Only (Exclude Out of Town)</option>
              <option value="custom">Custom Amounts (€)</option>
            </select>
          </div>

          <button type="submit">Add Expense</button>
        </div>

        {splitType === "custom" && (
          <div style={{ marginTop: "0.5rem" }}>
            <small className="muted">
              Enter exact euro amounts per roommate (must sum to €{totalAmount || "0.00"}):
            </small>
            {apartment.members?.map((m) => (
              <div key={m.id} className="form-row" style={{ alignItems: "center", marginTop: "0.35rem" }}>
                <label style={{ width: "130px" }}>{m.name}:</label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  placeholder="0.00"
                  value={customShares[m.id] ?? ""}
                  onChange={(e) =>
                    setCustomShares({ ...customShares, [m.id]: e.target.value })
                  }
                />
              </div>
            ))}
          </div>
        )}
      </form>

      {/* 2. Balances & Simplified Debts */}
      <div className="board-grid">
        {/* Net Balances */}
        <section className="card">
          <h3>Roommate Net Balances</h3>
          <ul className="memo-list">
            {treasury.balances.map((b) => (
              <li key={b.user_id} className="memo-item">
                <div>
                  <strong>{b.name}</strong>
                  {b.is_out_of_town && <span className="muted"> (Out of Town)</span>}
                  {treasury.slacker_tax_enabled && b.slacker_adjustment !== 0 && (
                    <div>
                      <small className="muted">
                        Includes Slacker Tax:{" "}
                        {b.slacker_adjustment > 0
                          ? `+€${b.slacker_adjustment.toFixed(2)} credit`
                          : `-€${Math.abs(b.slacker_adjustment).toFixed(2)} penalty`}
                      </small>
                    </div>
                  )}
                </div>

                <span
                  className={
                    b.net_balance >= 0 ? "badge badge-info" : "badge badge-warn"
                  }
                >
                  {b.net_balance >= 0
                    ? `+€${b.net_balance.toFixed(2)}`
                    : `-€${Math.abs(b.net_balance).toFixed(2)}`}
                </span>
              </li>
            ))}
          </ul>
        </section>

        {/* Simplified Debts ("Who Pays Whom") */}
        <section className="card">
          <h3>Who Pays Whom (Simplified)</h3>
          {treasury.simplified_debts.length === 0 ? (
            <p className="muted">Everyone is settled up!</p>
          ) : (
            <ul className="memo-list">
              {treasury.simplified_debts.map((d, idx) => (
                <li key={idx} className="memo-item">
                  <div>
                    <strong>{d.from_user_name}</strong> owes{" "}
                    <strong>{d.to_user_name}</strong>{" "}
                    <span className="badge badge-warn">€{d.amount.toFixed(2)}</span>
                  </div>
                  <button
                    type="button"
                    className="archive-btn"
                    onClick={() => handleSettleDebt(d)}
                  >
                    Settle Up
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {/* 3. Shared Expense Ledger */}
      <div className="card">
        <h3>Expense History</h3>
        {treasury.expenses.length === 0 ? (
          <p className="muted">No shared expenses logged yet.</p>
        ) : (
          <ul className="memo-list">
            {treasury.expenses.map((exp) => (
              <li key={exp.id} className="memo-item">
                <div>
                  <span className="badge badge-info">{exp.category}</span>{" "}
                  <strong>{exp.title}</strong> —{" "}
                  <strong>€{exp.total_amount.toFixed(2)}</strong>
                  <div className="memo-details">
                    Paid by <strong>{exp.paid_by_name}</strong> · {splitLabel(exp.split_type)} (
                    {exp.shares
                      .map((s) => `${s.user_name}: €${s.amount_owed.toFixed(2)}`)
                      .join(", ")}
                    )
                  </div>
                </div>
                <button
                  type="button"
                  className="delete-btn"
                  title="Delete expense"
                  onClick={() => handleDeleteExpense(exp.id)}
                >
                  ×
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* 4. Recent Settlements */}
      {treasury.settlements.length > 0 && (
        <div className="card">
          <h3>Recent Settlements</h3>
          <ul className="memo-list">
            {treasury.settlements.map((s) => (
              <li key={s.id} className="memo-item muted">
                <span>
                  <strong>{s.from_user_name}</strong> paid{" "}
                  <strong>{s.to_user_name}</strong> €{s.amount.toFixed(2)} ({s.note})
                </span>
                <small>{new Date(s.created_at).toLocaleDateString()}</small>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}