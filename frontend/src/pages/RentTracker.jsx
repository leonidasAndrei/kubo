import { useEffect, useState } from "react";
import {
  Receipt,
  Calendar,
  ChevronLeft,
  ChevronRight,
  UserCheck,
  Building2,
  CheckCircle2,
  Clock,
  SlidersHorizontal,
  Sparkles,
  Save,
  Users,
  Euro,
  Check,
} from "lucide-react";
import { apiGet, apiPatch } from "../api/client";
import { useAuth } from "../context/AuthContext";

export default function RentTracker() {
  const { user, apartment, saveSession } = useAuth();

  const [month, setMonth] = useState(() => new Date().toISOString().slice(0, 7));
  const [rentData, setRentData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [toast, setToast] = useState("");
  const [togglingId, setTogglingId] = useState(null);

  // Admin config state
  const [mode, setMode] = useState("single_collector");
  const [collectorId, setCollectorId] = useState("");
  const [dueDay, setDueDay] = useState(5);
  const [shares, setShares] = useState({});

  const showToast = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(""), 3500);
  };

  const shiftMonth = (delta) => {
    const [y, m] = month.split("-").map(Number);
    const d = new Date(y, m - 1 + delta, 1);
    const nextStr = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    setMonth(nextStr);
  };

  const formatMonthLabel = (ym) => {
    if (!ym) return "";
    const [y, m] = ym.split("-").map(Number);
    return new Date(y, m - 1, 1).toLocaleDateString("en-US", {
      month: "long",
      year: "numeric",
    });
  };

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

  const handleTogglePaid = async (payment) => {
    setError("");
    setTogglingId(payment.id);
    try {
      const updated = await apiPatch(`/rent/payment/${payment.id}/toggle`);
      const updatedPayments = rentData.payments.map((p) =>
        p.id === payment.id ? updated : p
      );
      const totalPaid = updatedPayments
        .filter((p) => p.is_paid)
        .reduce((sum, p) => sum + p.amount_due, 0);

      setRentData({
        ...rentData,
        total_paid: totalPaid,
        payments: updatedPayments,
      });

      showToast(
        updated.is_paid
          ? `Marked ${payment.user_name}'s rent as Paid!`
          : `Reverted ${payment.user_name}'s rent to Unpaid.`
      );
    } catch (err) {
      setError(err.message);
    } finally {
      setTimeout(() => setTogglingId(null), 350);
    }
  };

  const handleEqualizeShares = () => {
    const count = rentData?.payments?.length || 0;
    if (!count) return;
    const currentTotal = Object.values(shares).reduce(
      (sum, val) => sum + (Number(val) || 0),
      0
    );
    const totalToSplit = currentTotal > 0 ? currentTotal : 1200;
    const base = Math.floor((totalToSplit / count) * 100) / 100;
    const remainder = Number((totalToSplit - base * count).toFixed(2));

    const nextShares = {};
    rentData.payments.forEach((p, idx) => {
      nextShares[p.user_id] = Number((base + (idx === 0 ? remainder : 0)).toFixed(2));
    });
    setShares(nextShares);
  };

  const handleSaveConfig = async (e) => {
    e.preventDefault();
    setError("");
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

      if (shares[user.id] !== undefined) {
        saveSession(
          { ...user, room_rent_share: Number(shares[user.id]) },
          { ...apartment, ...res.apartment }
        );
      }

      showToast("Rent settings & room shares updated!");
      fetchRent(month);
    } catch (err) {
      setError(err.message);
    }
  };

  if (loading && !rentData) {
    return <div className="loader-pulse">Loading Rent Ledger...</div>;
  }

  const totalRent = rentData?.total_rent || 0;
  const totalPaid = rentData?.total_paid || 0;
  const remainingRent = Math.max(0, totalRent - totalPaid);
  const paidCount = rentData?.payments.filter((p) => p.is_paid).length || 0;
  const totalCount = rentData?.payments.length || 0;
  const pctCollected =
    totalRent > 0 ? Math.min(100, Math.round((totalPaid / totalRent) * 100)) : 0;

  // SVG Donut math
  const radius = 38;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (pctCollected / 100) * circumference;

  const configuredTotal = Object.values(shares).reduce(
    (sum, v) => sum + (Number(v) || 0),
    0
  );

  const canTogglePayment = (payment) =>
    user.is_admin ||
    payment.user_id === user.id ||
    (rentData?.rent_payment_mode === "single_collector" &&
      rentData?.rent_collector_id === user.id);

  return (
    <div className="fade-in">
      {/* Floating Toast Notification */}
      {toast && (
        <div className="toast-banner">
          <Sparkles size={16} />
          <span>{toast}</span>
        </div>
      )}

      {/* PAGE HEADER WITH MONTH STEPPER */}
      <div className="page-header-flex">
        <div>
          <h2 style={{ marginBottom: "0.2rem" }}>Rent Tracker</h2>
          <p className="muted" style={{ margin: 0 }}>
            Monthly room shares, collector routing, and payment verification.
          </p>
        </div>

        <div className="month-stepper">
          <button
            type="button"
            className="step-btn"
            onClick={() => shiftMonth(-1)}
            title="Previous month"
          >
            <ChevronLeft size={17} />
          </button>
          <div className="month-display">
            <Calendar size={15} className="icon-terracotta" />
            <input
              type="month"
              value={month}
              onChange={(e) => setMonth(e.target.value)}
              aria-label="Billing month"
            />
          </div>
          <button
            type="button"
            className="step-btn"
            onClick={() => shiftMonth(1)}
            title="Next month"
          >
            <ChevronRight size={17} />
          </button>
        </div>
      </div>

      {error && <p className="error-msg">{error}</p>}

      {/* TOP OVERVIEW CARDS: DONUT RING + PAYMENT ROUTING */}
      <div className="board-grid">
        {/* Card 1: Collection Progress Ring */}
        <section className="card card-accent-sage hover-lift">
          <div className="card-header-row">
            <h3>
              <span className="icon-box icon-box-sage">
                <Receipt size={17} />
              </span>
              {formatMonthLabel(month)} Collection
            </h3>
            <span className={pctCollected === 100 ? "badge badge-info" : "badge badge-warn"}>
              {paidCount}/{totalCount} Roommates Paid
            </span>
          </div>

          <div className="donut-row" style={{ marginTop: "0.35rem" }}>
            <svg width="92" height="92" className="donut-svg">
              <circle
                cx="46"
                cy="46"
                r={radius}
                stroke="#F2ECE3"
                strokeWidth="9"
                fill="none"
              />
              <circle
                cx="46"
                cy="46"
                r={radius}
                stroke={pctCollected === 100 ? "#3F6E58" : "#C85A32"}
                strokeWidth="9"
                fill="none"
                strokeDasharray={circumference}
                strokeDashoffset={strokeDashoffset}
                strokeLinecap="round"
                transform="rotate(-90 46 46)"
                style={{ transition: "stroke-dashoffset 0.7s cubic-bezier(0.22, 1, 0.36, 1)" }}
              />
              <text
                x="46"
                y="51"
                textAnchor="middle"
                fontSize="15"
                fontWeight="800"
                fill="#221E1B"
              >
                {pctCollected}%
              </text>
            </svg>

            <div>
              <div className="big-stat">
                €{totalPaid.toFixed(2)}{" "}
                <span className="muted" style={{ fontWeight: 500 }}>
                  / €{totalRent.toFixed(2)}
                </span>
              </div>
              <p className="muted" style={{ margin: "0.3rem 0 0" }}>
                {remainingRent === 0 ? (
                  <span className="text-sage">
                    <strong>All rent collected for {formatMonthLabel(month)}!</strong>
                  </span>
                ) : (
                  <>
                    Remaining due: <strong className="text-terracotta">€{remainingRent.toFixed(2)}</strong>
                  </>
                )}
              </p>
            </div>
          </div>
        </section>

        {/* Card 2: Payment Routing & Deadline */}
        <section className="card card-accent-terracotta hover-lift">
          <div className="card-header-row">
            <h3>
              <span className="icon-box icon-box-terracotta">
                {rentData?.rent_payment_mode === "single_collector" ? (
                  <UserCheck size={17} />
                ) : (
                  <Building2 size={17} />
                )}
              </span>
              Payment Routing & Due Date
            </h3>
            <span className="badge">Due: {rentData?.rent_due_day}th of month</span>
          </div>

          <div className="routing-banner">
            {rentData?.rent_payment_mode === "single_collector" ? (
              <>
                <div className="routing-title">
                  Single Collector Mode ·{" "}
                  <span className="text-terracotta">
                    {rentData?.rent_collector_name || "Unassigned"}
                  </span>
                </div>
                <p className="muted" style={{ margin: "0.25rem 0 0" }}>
                  Everyone sends their room share to{" "}
                  <strong>{rentData?.rent_collector_name || "the collector"}</strong> before the{" "}
                  <strong>{rentData?.rent_due_day}th</strong>, who transfers the lump sum to the landlord.
                </p>
              </>
            ) : (
              <>
                <div className="routing-title">Direct Payment to Landlord</div>
                <p className="muted" style={{ margin: "0.25rem 0 0" }}>
                  Each roommate transfers their individual share directly to the landlord by the{" "}
                  <strong>{rentData?.rent_due_day}th</strong> of the month.
                </p>
              </>
            )}
          </div>
        </section>
      </div>

      {/* ROOMMATE RENT LEDGER */}
      <section className="card hover-lift">
        <div className="card-header-row">
          <h3>
            <span className="icon-box icon-box-sage">
              <Users size={17} />
            </span>
            Roommate Shares ({formatMonthLabel(month)})
          </h3>
          <span className="muted">Unequal room pricing supported</span>
        </div>

        <ul className="memo-list">
          {rentData?.payments.map((p) => {
            const sharePct =
              totalRent > 0 ? Math.round((p.amount_due / totalRent) * 100) : 0;
            const isToggling = togglingId === p.id;

            return (
              <li key={p.id} className="rent-ledger-row item-slide">
                <div className="rent-user-col">
                  <div
                    className="avatar-circle"
                    style={{
                      background: p.is_paid ? "var(--sage)" : "var(--primary)",
                    }}
                  >
                    {p.user_name?.charAt(0).toUpperCase()}
                  </div>

                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ display: "flex", alignItems: "center", gap: "0.45rem", flexWrap: "wrap" }}>
                      <strong>{p.user_name}</strong>
                      {rentData?.rent_payment_mode === "single_collector" &&
                        rentData?.rent_collector_id === p.user_id && (
                          <span className="badge">Collector</span>
                        )}
                      {p.is_paid && p.paid_at && (
                        <small className="muted">
                          · Paid {new Date(p.paid_at).toLocaleDateString()}
                        </small>
                      )}
                    </div>

                    {/* Visual Share Bar */}
                    <div className="rent-share-bar-wrap">
                      <div className="bar-track" style={{ height: "7px", flex: 1, maxWidth: "220px" }}>
                        <div
                          className="bar-fill"
                          style={{
                            width: `${Math.max(6, sharePct)}%`,
                            background: p.is_paid ? "#3F6E58" : "#C85A32",
                          }}
                        />
                      </div>
                      <small className="muted">{sharePct}% of total</small>
                    </div>
                  </div>
                </div>

                <div className="rent-action-col">
                  <div className="rent-amount-tag">€{p.amount_due.toFixed(2)}</div>

                  <span className={p.is_paid ? "badge badge-info" : "badge badge-warn"}>
                    {p.is_paid ? (
                      <>
                        <CheckCircle2 size={12} /> Paid
                      </>
                    ) : (
                      <>
                        <Clock size={12} /> Unpaid
                      </>
                    )}
                  </span>

                  {canTogglePayment(p) && (
                    <button
                      type="button"
                      className={p.is_paid ? "archive-btn" : "done-btn"}
                      style={{ transform: isToggling ? "scale(0.95)" : "none" }}
                      onClick={() => handleTogglePaid(p)}
                    >
                      {p.is_paid ? (
                        "Mark Unpaid"
                      ) : (
                        <>
                          <Check size={14} /> Mark Paid
                        </>
                      )}
                    </button>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      </section>

      {/* ADMIN CONFIGURATION PANEL */}
      {user.is_admin && (
        <section className="card card-accent-terracotta">
          <div className="card-header-row">
            <h3>
              <span className="icon-box icon-box-terracotta">
                <SlidersHorizontal size={17} />
              </span>
              Admin: Payment Mode & Room Rent Shares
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

          <form onSubmit={handleSaveConfig} className="composer-form">
            {/* Segmented Mode Picker */}
            <div className="segmented-tabs" style={{ maxWidth: "460px", marginBottom: "0.25rem" }}>
              <button
                type="button"
                className={mode === "single_collector" ? "seg-tab active" : "seg-tab"}
                onClick={() => setMode("single_collector")}
              >
                <span className="btn-with-icon">
                  <UserCheck size={15} /> Single Collector
                </span>
              </button>
              <button
                type="button"
                className={mode === "direct_payment" ? "seg-tab active" : "seg-tab"}
                onClick={() => setMode("direct_payment")}
              >
                <span className="btn-with-icon">
                  <Building2 size={15} /> Direct to Landlord
                </span>
              </button>
            </div>

            <div className="form-row">
              {mode === "single_collector" && (
                <div>
                  <label>
                    <small><strong>Designated Collector: </strong></small>
                  </label>
                  <select
                    value={collectorId}
                    onChange={(e) => setCollectorId(e.target.value)}
                    required
                  >
                    <option value="">Select roommate...</option>
                    {rentData?.payments.map((p) => (
                      <option key={p.user_id} value={p.user_id}>
                        {p.user_name}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div>
                <label>
                  <small><strong>Monthly Due Day (1–31): </strong></small>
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
              {rentData?.payments.map((p) => (
                <div key={p.user_id} className="share-input-card">
                  <label>
                    <strong>{p.user_name}</strong>
                  </label>
                  <div className="euro-input-wrap">
                    <Euro size={14} className="muted" />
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
                  €{configuredTotal.toFixed(2)}
                </strong>
              </span>

              <button type="submit" className="btn-with-icon">
                <Save size={15} />
                <span>Save Rent Settings</span>
              </button>
            </div>
          </form>
        </section>
      )}
    </div>
  );
}