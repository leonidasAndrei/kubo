import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  Wallet,
  Receipt,
  Sparkles,
  Users,
  CalendarClock,
  ShoppingBag,
  Plane,
  CheckCircle2,
} from "lucide-react";
import { apiGet } from "../api/client";
import { useAuth } from "../context/AuthContext";

export default function Dashboard() {
  const { user, apartment } = useAuth();
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const currentMonth = new Date().toISOString().slice(0, 7);

  useEffect(() => {
    const loadSummary = async () => {
      try {
        const [memos, chores, rent, treasury] = await Promise.all([
          apiGet(`/bulletin/${apartment.id}`),
          apiGet(`/chores/${apartment.id}`),
          apiGet(`/rent/${apartment.id}?month=${currentMonth}`),
          apiGet(`/treasury/${apartment.id}`),
        ]);
        setSummary({ memos, chores, rent, treasury });
      } catch (err) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    };

    if (apartment?.id) loadSummary();
  }, [apartment?.id]);

  if (loading) return <div className="loader-pulse">Loading your apartment hub...</div>;
  if (error) return <p className="error-msg">{error}</p>;
  if (!summary) return null;

  const { memos, chores, rent, treasury } = summary;

  // Metrics
  const myBalanceObj = treasury.balances.find((b) => b.user_id === user.id);
  const myNetBalance = myBalanceObj ? myBalanceObj.net_balance : 0;
  const myRentObj = rent.payments.find((p) => p.user_id === user.id);

  // Rent Donut Progress %
  const rentPct =
    rent.total_rent > 0 ? Math.min(100, Math.round((rent.total_paid / rent.total_rent) * 100)) : 0;
  const radius = 34;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (rentPct / 100) * circumference;

  // Chore Bar Chart Max
  const maxChorePts = Math.max(
    10,
    ...chores.leaderboard.map((m) => m.chore_points)
  );

  // Expense Category Aggregation for Visual Breakdown
  const categoryTotals = treasury.expenses.reduce((acc, exp) => {
    acc[exp.category] = (acc[exp.category] || 0) + exp.total_amount;
    return acc;
  }, {});
  const totalSpent = Object.values(categoryTotals).reduce((a, b) => a + b, 0);
  const categoryColors = ["#c85a32", "#3f6e58", "#d97706", "#2563eb", "#7c3aed"];

  // Active memos
  const cutoffDate = new Date();
  cutoffDate.setDate(cutoffDate.getDate() - 3);
  const cutoffStr = cutoffDate.toISOString().slice(0, 10);

  const activeMemos = memos.filter((m) => {
    if (m.memo_type === "shopping") return !m.is_resolved;
    if (m.is_resolved) return false;
    return !m.event_date || m.event_date >= cutoffStr;
  });

  const upcomingEvents = activeMemos
    .filter((m) => m.memo_type === "guest_alert" || m.memo_type === "event")
    .sort((a, b) => (a.event_date || "").localeCompare(b.event_date || ""));

  const shoppingPending = activeMemos.filter((m) => m.memo_type === "shopping");

  return (
    <div className="fade-in">
      {/* HERO BANNER WITH CUSTOM ILLUSTRATION */}
      <div className="hero-banner">
        <div className="hero-text">
          {/* <span className="hero-eyebrow">
            {apartment.name} · {apartment.members?.length || 0}/{apartment.max_members} Roommates
          </span> */}
          <h1>Welcome home {user.name}!</h1>
          <p>
            {apartment.is_closed
              ? `Apartment is closedd for: ${apartment.close_reason}`
              : "Here is what is happening around the apartment today."}
          </p>
          <div className="hero-badges">
            <span className={user.is_out_of_town ? "badge badge-warn" : "badge badge-info"}>
              {user.is_out_of_town ? (
                <><Plane size={13} /> Out of Town</>
              ) : (
                <><CheckCircle2 size={13} /> At Home</>
              )}
            </span>
            <span className="badge">Invite:             
              <strong><code>{apartment.invite_code}</code></strong>
            </span>
          </div>
        </div>
        
      </div>

      {/* KPI STAT CARDS WITH DONUT CHART */}
      <div className="kpi-grid">
        {/* 1. Rent Ring Card */}
        <div className="card hover-lift">
          <div className="card-header-row">
            <h3><Receipt size={18} className="icon-terracotta" /> Rent ({currentMonth})</h3>
            <Link to="/rent" className="icon-link">Details <ArrowRight size={14} /></Link>
          </div>

          <div className="donut-row">
            <svg width="84" height="84" className="donut-svg">
              <circle cx="42" cy="42" r={radius} stroke="#F3EDE4" strokeWidth="8" fill="none" />
              <circle
                cx="42"
                cy="42"
                r={radius}
                stroke="#3F6E58"
                strokeWidth="8"
                fill="none"
                strokeDasharray={circumference}
                strokeDashoffset={strokeDashoffset}
                strokeLinecap="round"
                transform="rotate(-90 42 42)"
                style={{ transition: "stroke-dashoffset 0.7s ease" }}
              />
              <text x="42" y="46" textAnchor="middle" fontSize="14" fontWeight="800" fill="#231F1C">
                {rentPct}%
              </text>
            </svg>

            <div>
              <div className="big-stat">€{rent.total_paid.toFixed(0)} <span className="muted">/ €{rent.total_rent.toFixed(0)}</span></div>
              {myRentObj && (
                <div style={{ marginTop: "0.35rem" }}>
                  <span className={myRentObj.is_paid ? "badge badge-info" : "badge badge-warn"}>
                    Your share (€{myRentObj.amount_due}): {myRentObj.is_paid ? "Paid" : "Due"}
                  </span>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* 2. Treasury Card */}
        <div className="card hover-lift">
          <div className="card-header-row">
            <h3><Wallet size={18} className="icon-sage" /> Your Balance</h3>
            <Link to="/treasury" className="icon-link">Settle <ArrowRight size={14} /></Link>
          </div>
          <div className={`big-stat ${myNetBalance >= 0 ? "text-sage" : "text-terracotta"}`}>
            {myNetBalance >= 0
              ? `+€${myNetBalance.toFixed(2)}`
              : `-€${Math.abs(myNetBalance).toFixed(2)}`}
          </div>
          <p className="muted" style={{ marginTop: "0.35rem" }}>
            {myNetBalance >= 0
              ? "Roommates owe you this net amount."
              : "You owe this net amount across shared bills."}
          </p>
        </div>

        {/* 3. Chore Points Card */}
        <div className="card hover-lift">
          <div className="card-header-row">
            <h3><Sparkles size={18} className="icon-amber" /> Chore Points</h3>
            <Link to="/bulletin" className="icon-link">Log <ArrowRight size={14} /></Link>
          </div>
          <div className="big-stat">{user.chore_points} pts</div>
          <p className="muted" style={{ marginTop: "0.35rem" }}>
            House avg: <strong>{chores.average_points} pts</strong> ·{" "}
            {chores.slacker_tax_enabled ? "Slacker Tax ON" : "Slacker Tax OFF"}
          </p>
        </div>
      </div>

      {/* ANALYTICS ROW: CHORE BAR CHART & EXPENSE CATEGORY BAR */}
      <div className="board-grid">
        {/* Visual Chore Leaderboard Chart */}
        <section className="card hover-lift">
          <div className="card-header-row">
            <h3><Sparkles size={18} className="icon-terracotta" /> Chore Effort Comparison</h3>
            <span className="muted">Avg: {chores.average_points} pts</span>
          </div>

          <div className="bar-chart">
            {chores.leaderboard.map((m) => {
              const widthPct = Math.round((m.chore_points / maxChorePts) * 100);
              return (
                <div key={m.user_id} className="bar-row">
                  <div className="bar-label">
                    <span>
                      <strong>{m.name}</strong>
                      {m.is_out_of_town && <small className="muted"> (Away)</small>}
                    </span>
                    <span><strong>{m.chore_points} pts</strong></span>
                  </div>
                  <div className="bar-track">
                    <div
                      className="bar-fill"
                      style={{
                        width: `${Math.max(4, widthPct)}%`,
                        background: m.chore_points >= chores.average_points ? "#3F6E58" : "#C85A32",
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Expense Category Breakdown Chart */}
        <section className="card hover-lift">
          <div className="card-header-row">
            <h3><Wallet size={18} className="icon-sage" /> Shared Spending Breakdown</h3>
            <span className="muted">Total: €{totalSpent.toFixed(2)}</span>
          </div>

          {totalSpent === 0 ? (
            <p className="muted">No shared expenses logged yet.</p>
          ) : (
            <div>
              {/* Stacked Segmented Bar */}
              <div className="stacked-bar">
                {Object.entries(categoryTotals).map(([cat, amt], idx) => (
                  <div
                    key={cat}
                    title={`${cat}: €${amt.toFixed(2)}`}
                    style={{
                      width: `${(amt / totalSpent) * 100}%`,
                      backgroundColor: categoryColors[idx % categoryColors.length],
                      transition: "width 0.6s ease",
                    }}
                  />
                ))}
              </div>

              {/* Legend */}
              <div className="legend-grid">
                {Object.entries(categoryTotals).map(([cat, amt], idx) => (
                  <div key={cat} className="legend-item">
                    <span
                      className="legend-dot"
                      style={{ backgroundColor: categoryColors[idx % categoryColors.length] }}
                    />
                    <span>{cat}: <strong>€{amt.toFixed(2)}</strong></span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>
      </div>

      {/* BOTTOM ROW: UPCOMING DATES & SHOPPING */}
      <div className="board-grid">
        <section className="card hover-lift">
          <div className="card-header-row">
            <h3><CalendarClock size={18} className="icon-terracotta" /> Upcoming Guests & Events</h3>
            <Link to="/bulletin" className="icon-link">Board <ArrowRight size={14} /></Link>
          </div>
          {upcomingEvents.length === 0 ? (
            <p className="muted">No upcoming guests or events.</p>
          ) : (
            <ul className="memo-list">
              {upcomingEvents.slice(0, 4).map((item) => (
                <li key={item.id} className="memo-item">
                  <div>
                    <span className={item.memo_type === "guest_alert" ? "badge badge-warn" : "badge badge-info"}>
                      {item.event_date}
                    </span>{" "}
                    <strong>{item.title}</strong>
                    {item.details && <p className="memo-details">{item.details}</p>}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="card hover-lift">
          <div className="card-header-row">
            <h3><ShoppingBag size={18} className="icon-sage" /> Shopping List & Roommates</h3>
            <Link to="/bulletin" className="icon-link">Checklist <ArrowRight size={14} /></Link>
          </div>

          {shoppingPending.length > 0 ? (
            <div className="pill-wrap" style={{ marginBottom: "0.85rem" }}>
              {shoppingPending.map((s) => (
                <span key={s.id} className="badge badge-warn">🛒 {s.title}</span>
              ))}
            </div>
          ) : (
            <p className="muted">Shopping list is clear!</p>
          )}

          <div className="pill-wrap">
            {apartment.members?.map((m) => (
              <span key={m.id} className="badge">
                <Users size={12} /> {m.name} {m.is_out_of_town ? "(Away)" : "(Home)"}
              </span>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}