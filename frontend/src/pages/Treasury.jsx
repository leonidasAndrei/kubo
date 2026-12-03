import { useEffect, useState } from "react";
import {
  Wallet,
  PlusCircle,
  ArrowRight,
  CheckCircle2,
  Zap,
  Wifi,
  Recycle,
  ShoppingBag,
  Receipt,
  Users,
  UserCheck,
  Sliders,
  Trash2,
  Sparkles,
  Scale,
  History,
  Plane,
  Coins,
  Euro,
} from "lucide-react";
import { apiGet, apiPost, apiDelete } from "../api/client";
import { useAuth } from "../context/AuthContext";

const CATEGORIES = [
  { id: "Utilities", label: "Utilities", icon: Zap, color: "#c85a32" },
  { id: "Internet", label: "Internet", icon: Wifi, color: "#2563eb" },
  { id: "TARI", label: "TARI / Tax", icon: Recycle, color: "#3f6e58" },
  { id: "Groceries", label: "Groceries", icon: ShoppingBag, color: "#d97706" },
  { id: "General", label: "Other", icon: Receipt, color: "#7c3aed" },
];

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
  const [toast, setToast] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("ALL");

  // New expense form state
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState("Utilities");
  const [totalAmount, setTotalAmount] = useState("");
  const [paidById, setPaidById] = useState(user?.id || "");
  const [splitType, setSplitType] = useState("equal");
  const [customShares, setCustomShares] = useState({});

  const showToast = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(""), 3500);
  };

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

  // Custom split live math
  const membersList = apartment?.members || [];
  const presentMembers = membersList.filter((m) => !m.is_out_of_town);
  const customAllocated = Object.values(customShares).reduce(
    (sum, val) => sum + (Number(val) || 0),
    0
  );
  const targetTotal = Number(totalAmount) || 0;
  const customRemaining = Number((targetTotal - customAllocated).toFixed(2));

  const handleEqualizeCustom = () => {
    if (!membersList.length || targetTotal <= 0) return;
    const base = Math.floor((targetTotal / membersList.length) * 100) / 100;
    const remainder = Number((targetTotal - base * membersList.length).toFixed(2));
    const next = {};
    membersList.forEach((m, idx) => {
      next[m.id] = (base + (idx === 0 ? remainder : 0)).toFixed(2);
    });
    setCustomShares(next);
  };

  const handleAddExpense = async (e) => {
    e.preventDefault();
    setError("");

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
      showToast("Expense logged & balances recalculated!");
      fetchTreasury();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleDeleteExpense = async (expenseId) => {
    setError("");
    try {
      await apiDelete(`/treasury/expense/${expenseId}`);
      showToast("Expense removed from ledger.");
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
    try {
      await apiPost("/treasury/settle", {
        apartment_id: apartment.id,
        from_user_id: debt.from_user_id,
        to_user_id: debt.to_user_id,
        amount: debt.amount,
        note: "Settled via Kubo Treasury",
      });
      showToast(
        `Settled! ${debt.from_user_name} paid ${debt.to_user_name} €${debt.amount.toFixed(2)}.`
      );
      fetchTreasury();
    } catch (err) {
      setError(err.message);
    }
  };

  const splitMeta = (type) => {
    if (type === "present_only") return { label: "Present Only", badge: "badge-info" };
    if (type === "custom") return { label: "Custom Split", badge: "badge-warn" };
    return { label: "Equal Split", badge: "badge" };
  };

  const categoryMeta = (catId) =>
    CATEGORIES.find((c) => c.id === catId) || CATEGORIES[CATEGORIES.length - 1];

  if (loading) return <div className="loader-pulse">Loading Apartment Treasury...</div>;

  // Analytics & Filters
  const totalVolume = treasury.expenses.reduce((s, e) => s + e.total_amount, 0);
  const categoryTotals = treasury.expenses.reduce((acc, exp) => {
    acc[exp.category] = (acc[exp.category] || 0) + exp.total_amount;
    return acc;
  }, {});

  const myBalanceRow = treasury.balances.find((b) => b.user_id === user.id);
  const myNet = myBalanceRow ? myBalanceRow.net_balance : 0;

  const filteredExpenses =
    categoryFilter === "ALL"
      ? treasury.expenses
      : treasury.expenses.filter((e) => e.category === categoryFilter);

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
          <h2 style={{ marginBottom: "0.2rem" }}>Apartment Treasury</h2>
          <p className="muted" style={{ margin: 0 }}>
            Manage your expenses, split your bills and settle your debts.
          </p>
        </div>

        <div className="header-stat-pills">
          <span className={myNet >= 0 ? "badge badge-info" : "badge badge-warn"}>
            <Wallet size={13} /> Your Net:{" "}
            {myNet >= 0 ? `+€${myNet.toFixed(2)}` : `-€${Math.abs(myNet).toFixed(2)}`}
          </span>
          <span className="badge">
            <Receipt size={13} /> €{totalVolume.toFixed(2)} logged
          </span>
        </div>
      </div>

      {error && <p className="error-msg">{error}</p>}

      {/* =========================================================
          1. SMART EXPENSE COMPOSER
         ========================================================= */}
      <form onSubmit={handleAddExpense} className="card composer-card">
        <div className="card-header-row" style={{ marginBottom: "0.25rem" }}>
          <h3>
            <span className="icon-box icon-box-terracotta">
              <PlusCircle size={17} />
            </span>
            Log Shared Expense
          </h3>
        </div>

        {/* Category Icon Pills */}
        <div className="type-pill-bar">
          {CATEGORIES.map((cat) => {
            const Icon = cat.icon;
            const active = category === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                className={active ? "type-pill active" : "type-pill"}
                onClick={() => setCategory(cat.id)}
              >
                <Icon size={14} />
                <span>{cat.label}</span>
              </button>
            );
          })}
        </div>

        {/* Title, Total Amount & Payer Row */}
        <div className="form-row">
          <input
            type="text"
            placeholder="What was this for?"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            required
          />

          <div className="euro-input-wrap" style={{ width: "135px", padding: "0.1rem 0.65rem" }}>
            <Euro size={15} className="muted" />
            <input
              type="number"
              step="0.01"
              min="0.01"
              placeholder="0.00"
              value={totalAmount}
              onChange={(e) => setTotalAmount(e.target.value)}
              required
            />
          </div>

          <div className="payer-select-wrap">
            <small className="muted">Paid by</small>
            <select
              value={paidById}
              onChange={(e) => setPaidById(e.target.value)}
              required
            >
              {membersList.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Interactive Split Mode Cards */}
        <div className="split-mode-grid">
          <button
            type="button"
            className={splitType === "equal" ? "split-card active" : "split-card"}
            onClick={() => setSplitType("equal")}
          >
            <div className="split-card-top">
              <Users size={16} />
              <strong>Equal Split</strong>
            </div>
            <small>All {membersList.length} roommates share evenly</small>
          </button>

          <button
            type="button"
            className={splitType === "present_only" ? "split-card active" : "split-card"}
            onClick={() => setSplitType("present_only")}
          >
            <div className="split-card-top">
              <UserCheck size={16} />
              <strong>Present Only</strong>
            </div>
            <small>
              Only {presentMembers.length} roommate(s) at home (skips Away)
            </small>
          </button>

          <button
            type="button"
            className={splitType === "custom" ? "split-card active" : "split-card"}
            onClick={() => setSplitType("custom")}
          >
            <div className="split-card-top">
              <Sliders size={16} />
              <strong>Custom Amounts</strong>
            </div>
            <small>Assign exact € shares per person</small>
          </button>
        </div>

        {/* Custom Shares Editor */}
        {splitType === "custom" && (
          <div className="custom-split-drawer fade-in">
            <div className="card-header-row" style={{ marginBottom: "0.5rem" }}>
              <small>
                <strong>Assign Euro Shares</strong> ·{" "}
                <span
                  className={
                    Math.abs(customRemaining) <= 0.01 ? "text-sage" : "text-terracotta"
                  }
                >
                  {Math.abs(customRemaining) <= 0.01
                    ? "✓ Matches total!"
                    : `Remaining to assign: €${customRemaining.toFixed(2)}`}
                </span>
              </small>
              {targetTotal > 0 && (
                <button
                  type="button"
                  className="archive-btn"
                  onClick={handleEqualizeCustom}
                >
                  Split €{targetTotal.toFixed(2)} Equally
                </button>
              )}
            </div>

            <div className="shares-edit-grid">
              {membersList.map((m) => (
                <div key={m.id} className="share-input-card" style={{ background: "#ffffff" }}>
                  <label>
                    <strong>{m.name}</strong>
                  </label>
                  <div className="euro-input-wrap">
                    <Euro size={14} className="muted" />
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
                </div>
              ))}
            </div>
          </div>
        )}

        <div style={{ display: "flex", justifyContent: "flex-end" }}>
          <button type="submit" className="btn-with-icon">
            <PlusCircle size={16} />
            <span>Add Expense to Treasury</span>
          </button>
        </div>
      </form>

      {/* =========================================================
          2. NET BALANCES & SIMPLIFIED DEBTS ("WHO PAYS WHOM")
         ========================================================= */}
      <div className="board-grid">
        {/* Net Balances Card */}
        <section className="card card-accent-sage hover-lift">
          <div className="card-header-row">
            <h3>
              <span className="icon-box icon-box-sage">
                <Scale size={17} />
              </span>
              Roommate Net Positions
            </h3>
            {treasury.slacker_tax_enabled && (
              <span className="badge badge-warn">
                <Coins size={12} /> Slacker Tax Included
              </span>
            )}
          </div>

          <ul className="memo-list">
            {treasury.balances.map((b) => {
              const isPositive = b.net_balance >= 0;
              return (
                <li key={b.user_id} className="memo-item" style={{ alignItems: "center" }}>
                  <div style={{ display: "flex", alignItems: "center", gap: "0.7rem" }}>
                    <div
                      className="avatar-circle"
                      style={{
                        background: isPositive ? "var(--sage)" : "var(--primary)",
                      }}
                    >
                      {b.name?.charAt(0).toUpperCase()}
                    </div>
                    <div>
                      <div style={{ display: "flex", alignItems: "center", gap: "0.4rem" }}>
                        <strong>{b.name}</strong>
                        {b.is_out_of_town && (
                          <span className="badge">
                            <Plane size={11} /> Away
                          </span>
                        )}
                      </div>
                      {treasury.slacker_tax_enabled && b.slacker_adjustment !== 0 && (
                        <small className="muted">
                          Slacker Tax:{" "}
                          {b.slacker_adjustment > 0
                            ? `+€${b.slacker_adjustment.toFixed(2)} credit`
                            : `-€${Math.abs(b.slacker_adjustment).toFixed(2)} penalty`}
                        </small>
                      )}
                    </div>
                  </div>

                  <span
                    className={isPositive ? "badge badge-info" : "badge badge-warn"}
                    style={{ fontSize: "0.86rem", padding: "0.3rem 0.7rem" }}
                  >
                    {isPositive
                      ? `+€${b.net_balance.toFixed(2)}`
                      : `-€${Math.abs(b.net_balance).toFixed(2)}`}
                  </span>
                </li>
              );
            })}
          </ul>
        </section>

        {/* Simplified Debts Card */}
        <section className="card card-accent-terracotta hover-lift">
          <div className="card-header-row">
            <h3>
              <span className="icon-box icon-box-terracotta">
                <ArrowRight size={17} />
              </span>
              Simplified Transfers
            </h3>
            <span className="badge">
              {treasury.simplified_debts.length} transfer(s)
            </span>
          </div>

          {treasury.simplified_debts.length === 0 ? (
            <div className="empty-state">
              <CheckCircle2 size={28} className="icon-sage" />
              <p>
                <strong>All squared up!</strong> Nobody owes anything right now.
              </p>
            </div>
          ) : (
            <ul className="memo-list">
              {treasury.simplified_debts.map((d, idx) => (
                <li key={idx} className="debt-transfer-card item-slide">
                  <div className="debt-flow">
                    <strong>{d.from_user_name}</strong>
                    <span className="debt-arrow-pill">
                      pays <ArrowRight size={13} />
                    </span>
                    <strong>{d.to_user_name}</strong>
                  </div>

                  <div className="item-actions">
                    <span className="rent-amount-tag" style={{ minWidth: "auto" }}>
                      €{d.amount.toFixed(2)}
                    </span>
                    <button
                      type="button"
                      className="done-btn"
                      onClick={() => handleSettleDebt(d)}
                    >
                      <CheckCircle2 size={14} />
                      <span>Settle Up</span>
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {/* =========================================================
          3. SPENDING BREAKDOWN & FILTERABLE EXPENSE LEDGER
         ========================================================= */}
      <section className="card">
        <div className="card-header-row" style={{ flexWrap: "wrap", gap: "0.6rem" }}>
          <h3>
            <span className="icon-box icon-box-terracotta">
              <Receipt size={17} />
            </span>
            Shared Expense History
          </h3>

          {/* Category Filter Pills */}
          <div className="type-pill-bar">
            <button
              type="button"
              className={categoryFilter === "ALL" ? "type-pill active" : "type-pill"}
              onClick={() => setCategoryFilter("ALL")}
              style={{ padding: "0.3rem 0.7rem", fontSize: "0.78rem" }}
            >
              All ({treasury.expenses.length})
            </button>
            {CATEGORIES.map((c) => {
              const count = treasury.expenses.filter((e) => e.category === c.id).length;
              if (count === 0) return null;
              return (
                <button
                  key={c.id}
                  type="button"
                  className={categoryFilter === c.id ? "type-pill active" : "type-pill"}
                  onClick={() => setCategoryFilter(c.id)}
                  style={{ padding: "0.3rem 0.7rem", fontSize: "0.78rem" }}
                >
                  {c.label} ({count})
                </button>
              );
            })}
          </div>
        </div>

        {/* Visual Category Stacked Bar */}
        {totalVolume > 0 && (
          <div style={{ marginBottom: "1rem" }}>
            <div className="stacked-bar">
              {CATEGORIES.map((c) => {
                const amt = categoryTotals[c.id] || 0;
                if (amt <= 0) return null;
                return (
                  <div
                    key={c.id}
                    title={`${c.label}: €${amt.toFixed(2)}`}
                    style={{
                      width: `${(amt / totalVolume) * 100}%`,
                      backgroundColor: c.color,
                      transition: "width 0.6s ease",
                    }}
                  />
                );
              })}
            </div>
            <div className="legend-grid">
              {CATEGORIES.map((c) => {
                const amt = categoryTotals[c.id] || 0;
                if (amt <= 0) return null;
                return (
                  <div key={c.id} className="legend-item">
                    <span className="legend-dot" style={{ backgroundColor: c.color }} />
                    <span>
                      {c.label}: <strong>€{amt.toFixed(2)}</strong>
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Expense List */}
        {filteredExpenses.length === 0 ? (
          <div className="empty-state">
            <Receipt size={26} className="muted" />
            <p>No expenses found for this filter.</p>
          </div>
        ) : (
          <ul className="memo-list">
            {filteredExpenses.map((exp) => {
              const cat = categoryMeta(exp.category);
              const CatIcon = cat.icon;
              const sMeta = splitMeta(exp.split_type);

              return (
                <li key={exp.id} className="expense-row item-slide">
                  <div className="expense-left">
                    <div
                      className="icon-box"
                      style={{
                        backgroundColor: `${cat.color}18`,
                        color: cat.color,
                        width: "36px",
                        height: "36px",
                      }}
                    >
                      <CatIcon size={18} />
                    </div>

                    <div>
                      <div style={{ display: "flex", alignItems: "center", gap: "0.45rem", flexWrap: "wrap" }}>
                        <strong>{exp.title}</strong>
                        <span className={`badge ${sMeta.badge}`}>{sMeta.label}</span>
                        <small className="muted">
                          · Paid by <strong>{exp.paid_by_name}</strong> on{" "}
                          {new Date(exp.created_at).toLocaleDateString()}
                        </small>
                      </div>

                      {/* Individual Share Pills */}
                      <div className="pill-wrap" style={{ marginTop: "0.4rem" }}>
                        {exp.shares.map((s) => (
                          <span key={s.id} className="share-chip">
                            {s.user_name}: <strong>€{s.amount_owed.toFixed(2)}</strong>
                          </span>
                        ))}
                      </div>
                    </div>
                  </div>

                  <div className="item-actions">
                    <span className="rent-amount-tag">€{exp.total_amount.toFixed(2)}</span>
                    <button
                      type="button"
                      className="delete-btn"
                      title="Delete expense"
                      onClick={() => handleDeleteExpense(exp.id)}
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {/* =========================================================
          4. SETTLEMENT LOG
         ========================================================= */}
      {treasury.settlements.length > 0 && (
        <section className="card">
          <div className="card-header-row">
            <h3>
              <span className="icon-box icon-box-sage">
                <History size={17} />
              </span>
              Recorded Settlements
            </h3>
            <span className="muted">{treasury.settlements.length} transfer(s)</span>
          </div>

          <ul className="memo-list">
            {treasury.settlements.map((s) => (
              <li key={s.id} className="memo-item muted">
                <span style={{ display: "inline-flex", alignItems: "center", gap: "0.4rem", flexWrap: "wrap" }}>
                  <CheckCircle2 size={14} className="icon-sage" />
                  <strong style={{ color: "var(--text-main)" }}>{s.from_user_name}</strong> paid{" "}
                  <strong style={{ color: "var(--text-main)" }}>{s.to_user_name}</strong>{" "}
                  <span className="badge badge-info">€{s.amount.toFixed(2)}</span>
                  <span>({s.note})</span>
                </span>
                <small>{new Date(s.created_at).toLocaleDateString()}</small>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}