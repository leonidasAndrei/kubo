import { useEffect, useState } from "react";
import {
  ShoppingCart,
  UserPlus,
  Calendar,
  Megaphone,
  Sparkles,
  Trophy,
  Plus,
  Check,
  Archive,
  RotateCcw,
  Trash2,
  Send,
  Flame,
  Coins,
  Plane,
  ChevronDown,
  ChevronUp,
  Info,
} from "lucide-react";
import { apiGet, apiPost, apiPatch, apiDelete } from "../api/client";
import { useAuth } from "../context/AuthContext";

const MEMO_TYPES = [
  { id: "info", label: "House Notice", icon: Megaphone, placeholder: "Announcement title" },
  { id: "shopping", label: "Shopping", icon: ShoppingCart, placeholder: "Item to buy" },
  { id: "guest_alert", label: "Guest Alert", icon: UserPlus, placeholder: "Who is visiting?" },
  { id: "event", label: "Flat Event", icon: Calendar, placeholder: "Event name" },
];

export default function BulletinBoard() {
  const { user, apartment, saveSession } = useAuth();
  const [memos, setMemos] = useState([]);
  const [choresData, setChoresData] = useState({
    slacker_tax_enabled: false,
    slacker_point_value: 0.5,
    average_points: 0,
    leaderboard: [],
    chores: [],
    recent_logs: [],
  });
  const [slackerRateInput, setSlackerRateInput] = useState("0.50");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [toast, setToast] = useState("");
  const [showArchived, setShowArchived] = useState(false);
  const [completingChoreId, setCompletingChoreId] = useState(null);

  // New memo form state
  const [memoType, setMemoType] = useState("info");
  const [title, setTitle] = useState("");
  const [details, setDetails] = useState("");
  const [eventDate, setEventDate] = useState("");

  // New chore form state
  const [choreTitle, setChoreTitle] = useState("");
  const [chorePoints, setChorePoints] = useState(5);
  const [choreFrequency, setChoreFrequency] = useState("Weekly");

  const showToast = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(""), 3500);
  };

  const fetchBoardData = async () => {
    try {
      const [memosRes, choresRes] = await Promise.all([
        apiGet(`/bulletin/${apartment.id}`),
        apiGet(`/chores/${apartment.id}`),
      ]);
      setMemos(memosRes);
      setChoresData(choresRes);
      setSlackerRateInput(Number(choresRes.slacker_point_value).toFixed(2));
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (apartment?.id) fetchBoardData();
  }, [apartment?.id]);

  // --- MEMO HANDLERS ---
  const handleCreateMemo = async (e) => {
    e.preventDefault();
    setError("");
    try {
      const created = await apiPost("/bulletin", {
        apartment_id: apartment.id,
        author_id: user.id,
        memo_type: memoType,
        title,
        details: memoType === "shopping" ? null : details,
        event_date: memoType !== "shopping" && eventDate ? eventDate : null,
      });
      setMemos([created, ...memos]);
      setTitle("");
      setDetails("");
      setEventDate("");
      showToast("Posted to the apartment board!");
    } catch (err) {
      setError(err.message);
    }
  };

  const handleToggleResolve = async (memoId) => {
    try {
      const updated = await apiPatch(`/bulletin/${memoId}/toggle`);
      setMemos(memos.map((m) => (m.id === memoId ? updated : m)));
    } catch (err) {
      setError(err.message);
    }
  };

  const handleDeleteMemo = async (memoId) => {
    try {
      await apiDelete(`/bulletin/${memoId}`);
      setMemos(memos.filter((m) => m.id !== memoId));
    } catch (err) {
      setError(err.message);
    }
  };

  // --- CHORE & SLACKER TAX HANDLERS ---
  const handleCreateChore = async (e) => {
    e.preventDefault();
    setError("");
    try {
      await apiPost("/chores", {
        apartment_id: apartment.id,
        title: choreTitle,
        points: Number(chorePoints),
        frequency: choreFrequency,
      });
      setChoreTitle("");
      setChorePoints(5);
      showToast("Added new chore to the board!");
      fetchBoardData();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleCompleteChore = async (choreId) => {
    setError("");
    setCompletingChoreId(choreId);
    try {
      const res = await apiPost(`/chores/${choreId}/complete`, {
        user_id: user.id,
      });
      saveSession(res.user, apartment);
      showToast(res.message);
      await fetchBoardData();
    } catch (err) {
      setError(err.message);
    } finally {
      setTimeout(() => setCompletingChoreId(null), 450);
    }
  };

  const handleDeleteChore = async (choreId) => {
    setError("");
    try {
      await apiDelete(`/chores/${choreId}`);
      fetchBoardData();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleToggleSlackerTax = async (enabled) => {
    setError("");
    try {
      const res = await apiPatch(`/chores/${apartment.id}/slacker-settings`, {
        admin_id: user.id,
        slacker_tax_enabled: enabled,
      });
      saveSession(user, { ...apartment, slacker_tax_enabled: res.slacker_tax_enabled });
      showToast(enabled ? "Slacker Tax activated!" : "Slacker Tax turned off.");
      fetchBoardData();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleUpdateSlackerRate = async (e) => {
    e.preventDefault();
    setError("");
    try {
      const res = await apiPatch(`/chores/${apartment.id}/slacker-settings`, {
        admin_id: user.id,
        slacker_point_value: Number(slackerRateInput),
      });
      saveSession(user, { ...apartment, slacker_point_value: res.slacker_point_value });
      showToast(`Slacker Tax rate set to €${Number(res.slacker_point_value).toFixed(2)}/pt.`);
      fetchBoardData();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleResetCycle = async () => {
    if (!window.confirm("Reset everyone's chore points to 0 for a new cycle?")) return;
    setError("");
    try {
      await apiPost(`/chores/${apartment.id}/reset`, { admin_id: user.id });
      saveSession({ ...user, chore_points: 0 }, apartment);
      showToast("Chore cycle reset to 0 pts!");
      fetchBoardData();
    } catch (err) {
      setError(err.message);
    }
  };

  // --- SOFT-ARCHIVE FILTERING ---
  const cutoffDate = new Date();
  cutoffDate.setDate(cutoffDate.getDate() - 3);
  const cutoffStr = [
    cutoffDate.getFullYear(),
    String(cutoffDate.getMonth() + 1).padStart(2, "0"),
    String(cutoffDate.getDate()).padStart(2, "0"),
  ].join("-");

  const isArchived = (memo) => {
    if (memo.memo_type === "shopping") return false;
    if (memo.is_resolved) return true;
    return Boolean(memo.event_date) && memo.event_date < cutoffStr;
  };

  const shoppingItems = memos.filter((m) => m.memo_type === "shopping");
  const uncheckedShopping = shoppingItems.filter((m) => !m.is_resolved).length;
  const guestAlerts = memos.filter((m) => m.memo_type === "guest_alert" && !isArchived(m));
  const events = memos
    .filter((m) => m.memo_type === "event" && !isArchived(m))
    .sort((a, b) => (a.event_date || "").localeCompare(b.event_date || ""));
  const infoMemos = memos.filter((m) => m.memo_type === "info" && !isArchived(m));
  const archivedMemos = memos.filter(isArchived);

  const activeTypeConfig = MEMO_TYPES.find((t) => t.id === memoType) || MEMO_TYPES[0];
  const maxLeaderboardPts = Math.max(10, ...choresData.leaderboard.map((e) => e.chore_points));

  const typeLabel = (type) => {
    if (type === "guest_alert") return "Guest Alert";
    if (type === "event") return "Event";
    return "Notice";
  };

  if (loading) return <div className="loader-pulse">Loading Bulletin Board & Chores...</div>;

  return (
    <div className="fade-in">
      {/* Floating Toast Notification */}
      {toast && (
        <div className="toast-banner">
          <Sparkles size={16} />
          <span>{toast}</span>
        </div>
      )}

      {/* Page Header */}
      <div className="page-header-flex">
        <div>
          <h2 style={{ marginBottom: "0.2rem" }}>Bulletin Board & Chores</h2>
          <p className="muted" style={{ margin: 0 }}>
            Coordinate groceries, visitors, house events, and earn chore points.
          </p>
        </div>

        <div className="header-stat-pills">
          <span className="badge badge-info">
            <Flame size={13} /> Your Points: {user.chore_points} pts
          </span>
          <span className="badge">
            <ShoppingCart size={13} /> {uncheckedShopping} to buy
          </span>
        </div>
      </div>

      {error && <p className="error-msg">{error}</p>}

      {/* VISUAL COMPOSER CARD WITH ICON PILL SELECTOR */}
      <form onSubmit={handleCreateMemo} className="card composer-card">
        <div className="type-pill-bar">
          {MEMO_TYPES.map((t) => {
            const Icon = t.icon;
            const isSelected = memoType === t.id;
            return (
              <button
                key={t.id}
                type="button"
                className={isSelected ? "type-pill active" : "type-pill"}
                onClick={() => setMemoType(t.id)}
              >
                <Icon size={15} />
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>

        <div className="form-row">
          <input
            type="text"
            placeholder={activeTypeConfig.placeholder}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            required
          />

          {memoType !== "shopping" && (
            <input
              type="date"
              title={
                memoType === "info"
                  ? "Optional date (auto-archives 3 days after)"
                  : "Event or arrival date"
              }
              value={eventDate}
              onChange={(e) => setEventDate(e.target.value)}
              required={memoType === "guest_alert" || memoType === "event"}
            />
          )}

          <button type="submit" className="btn-with-icon">
            <Send size={15} />
            <span>Post</span>
          </button>
        </div>

        {memoType !== "shopping" && (
          <input
            type="text"
            placeholder="Add extra notes, times, or details (optional)..."
            value={details}
            onChange={(e) => setDetails(e.target.value)}
          />
        )}
      </form>

      {/* =========================================================
          SECTION 1: CHORES & LEADERBOARD (FEATURED TOP ROW)
         ========================================================= */}
      <div className="board-grid">
        {/* Chores Task Board */}
        <section className="card card-accent-sage hover-lift">
          <div className="card-header-row">
            <h3>
              <span className="icon-box icon-box-sage">
                <Sparkles size={17} />
              </span>
              Chores
            </h3>
            <span className="badge badge-info">{choresData.chores.length} tasks</span>
          </div>

          {/* Add Chore Inline Form */}
          <form onSubmit={handleCreateChore} className="chore-add-bar">
            <input
              type="text"
              placeholder="New task (e.g. Clean oven)..."
              value={choreTitle}
              onChange={(e) => setChoreTitle(e.target.value)}
              required
            />
            <div className="pts-input-wrap" title="Point reward">
              <input
                type="number"
                min="1"
                max="100"
                value={chorePoints}
                onChange={(e) => setChorePoints(e.target.value)}
                required
              />
              <span>pts</span>
            </div>
            <select value={choreFrequency} onChange={(e) => setChoreFrequency(e.target.value)}>
              <option value="Weekly">Weekly</option>
              <option value="Tue & Fri">Tue & Fri</option>
              <option value="As needed">As needed</option>
            </select>
            <button type="submit" className="btn-with-icon" title="Add chore">
              <Plus size={16} />
              <span>Add</span>
            </button>
          </form>

          {choresData.chores.length === 0 ? (
            <div className="empty-state">
              <Sparkles size={26} className="muted" />
              <p>No chores set up yet. Add your first apartment task above!</p>
            </div>
          ) : (
            <ul className="memo-list">
              {choresData.chores.map((chore) => {
                const isJustDone = completingChoreId === chore.id;
                return (
                  <li key={chore.id} className="memo-item item-slide">
                    <div>
                      <div style={{ display: "flex", alignItems: "center", gap: "0.45rem", flexWrap: "wrap" }}>
                        <strong>{chore.title}</strong>
                        <span className="badge badge-info">+{chore.points} pts</span>
                      </div>
                      <small className="muted">{chore.frequency}</small>
                    </div>

                    <div className="item-actions">
                      <button
                        type="button"
                        className={isJustDone ? "done-btn completed" : "done-btn"}
                        onClick={() => handleCompleteChore(chore.id)}
                      >
                        <Check size={14} />
                        <span>{isJustDone ? "Awarded!" : "Done"}</span>
                      </button>
                      <button
                        type="button"
                        className="delete-btn"
                        title="Remove chore"
                        onClick={() => handleDeleteChore(chore.id)}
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

        {/* Chore Leaderboard & Optional Slacker Tax */}
        <section className="card card-accent-terracotta hover-lift">
          <div className="card-header-row">
            <h3>
              <span className="icon-box icon-box-terracotta">
                <Trophy size={17} />
              </span>
              Chore Standings
            </h3>
            {user.is_admin && (
              <button
                type="button"
                className="archive-btn btn-with-icon"
                onClick={handleResetCycle}
                title="Reset all roommate points to 0"
              >
                <RotateCcw size={13} />
                <span>Reset Cycle</span>
              </button>
            )}
          </div>

          <p className="muted" style={{ marginBottom: "0.85rem" }}>
            House Average: <strong>{choresData.average_points} pts</strong> ·{" "}
            {choresData.slacker_tax_enabled ? (
              <span className="text-terracotta">
                <strong>Slacker Tax: €{Number(choresData.slacker_point_value).toFixed(2)}/pt</strong>
              </span>
            ) : (
              "Slacker Tax: Off"
            )}
          </p>

          {/* Animated Progress Bars per Roommate */}
          <div className="bar-chart" style={{ marginBottom: "0.95rem" }}>
            {choresData.leaderboard.map((entry, index) => {
              const pct = Math.round((entry.chore_points / maxLeaderboardPts) * 100);
              const isAboveAvg = entry.chore_points >= choresData.average_points;
              return (
                <div key={entry.user_id} className="bar-row">
                  <div className="bar-label">
                    <span style={{ display: "inline-flex", alignItems: "center", gap: "0.4rem" }}>
                      <strong>
                        {index === 0 && entry.chore_points > 0 ? "👑 " : ""}
                        {entry.name}
                      </strong>
                      {entry.is_out_of_town && (
                        <span className="badge">
                          <Plane size={11} /> Away
                        </span>
                      )}
                    </span>

                    <span style={{ display: "inline-flex", alignItems: "center", gap: "0.45rem" }}>
                      <strong>{entry.chore_points} pts</strong>
                      {choresData.slacker_tax_enabled && !entry.is_out_of_town && (
                        entry.slacker_tax > 0 ? (
                          <span className="badge badge-warn">
                            -€{entry.slacker_tax.toFixed(2)}
                          </span>
                        ) : (
                          <span className="badge badge-info">Safe</span>
                        )
                      )}
                    </span>
                  </div>

                  <div className="bar-track">
                    <div
                      className="bar-fill"
                      style={{
                        width: `${Math.max(4, pct)}%`,
                        background: entry.is_out_of_town
                          ? "#a89f96"
                          : isAboveAvg
                          ? "#3F6E58"
                          : "#C85A32",
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>

          {/* Admin-only Slacker Tax Control Box */}
          {user.is_admin && (
            <div className="admin-slacker-box">
              <label className="switch-row">
                <input
                  type="checkbox"
                  checked={choresData.slacker_tax_enabled}
                  onChange={(e) => handleToggleSlackerTax(e.target.checked)}
                />
                <span>
                  <Coins size={14} style={{ verticalAlign: "-2px", marginRight: "4px" }} />
                  <strong>Enable Slacker Tax</strong> (euro penalty below house avg)
                </span>
              </label>

              {choresData.slacker_tax_enabled && (
                <form
                  onSubmit={handleUpdateSlackerRate}
                  className="form-row"
                  style={{ marginTop: "0.55rem" }}
                >
                  <label>
                    <small><strong>Penalty Rate (€/pt):</strong></small>
                  </label>
                  <input
                    type="number"
                    step="0.05"
                    min="0"
                    value={slackerRateInput}
                    onChange={(e) => setSlackerRateInput(e.target.value)}
                    style={{ width: "85px", padding: "0.35rem 0.5rem" }}
                    required
                  />
                  <button type="submit" className="archive-btn">
                    Save Rate
                  </button>
                </form>
              )}
            </div>
          )}

          {/* Recent Activity Ticker */}
          {choresData.recent_logs.length > 0 && (
            <div className="activity-feed">
              <small className="muted"><strong>Recent Completions</strong></small>
              <ul className="memo-list">
                {choresData.recent_logs.slice(0, 4).map((log) => (
                  <li key={log.id} className="memo-item muted" style={{ padding: "0.32rem 0", fontSize: "0.83rem" }}>
                    <span>
                      ✓ <strong>{log.user_name}</strong> finished <em>{log.chore_title}</em>
                    </span>
                    <span className="text-sage"><strong>+{log.points_earned} pts</strong></span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>
      </div>

      {/* =========================================================
          SECTION 2: 4 BULLETIN BOARD CARDS
         ========================================================= */}
      <div className="board-grid">
        {/* 1. Shopping List */}
        <section className="card hover-lift">
          <div className="card-header-row">
            <h3>
              <span className="icon-box icon-box-sage">
                <ShoppingCart size={17} />
              </span>
              Shopping List
            </h3>
            <span className="badge">{uncheckedShopping} needed</span>
          </div>

          {shoppingItems.length === 0 ? (
            <div className="empty-state">
              <ShoppingCart size={24} className="muted" />
              <p>Fridge and pantry are stocked!</p>
            </div>
          ) : (
            <ul className="memo-list">
              {shoppingItems.map((item) => (
                <li key={item.id} className="memo-item item-slide">
                  <label className={item.is_resolved ? "strike" : ""}>
                    <input
                      type="checkbox"
                      checked={item.is_resolved}
                      onChange={() => handleToggleResolve(item.id)}
                    />
                    <span>{item.title}</span>
                  </label>
                  <button
                    type="button"
                    className="delete-btn"
                    title="Delete item"
                    onClick={() => handleDeleteMemo(item.id)}
                  >
                    <Trash2 size={15} />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* 2. Guest Alerts */}
        <section className="card hover-lift">
          <div className="card-header-row">
            <h3>
              <span className="icon-box icon-box-amber">
                <UserPlus size={17} />
              </span>
              Guest Alerts
            </h3>
            <span className="badge badge-warn">{guestAlerts.length} active</span>
          </div>

          {guestAlerts.length === 0 ? (
            <div className="empty-state">
              <UserPlus size={24} className="muted" />
              <p>No overnight guests announced right now.</p>
            </div>
          ) : (
            <ul className="memo-list">
              {guestAlerts.map((item) => (
                <li key={item.id} className="memo-item item-slide">
                  <div>
                    <span className="badge badge-warn">{item.event_date || "TBD"}</span>{" "}
                    <strong>{item.title}</strong>
                    {item.details && <p className="memo-details">{item.details}</p>}
                    <small className="muted">Posted by {item.author_name}</small>
                  </div>
                  <div className="item-actions">
                    <button
                      type="button"
                      className="archive-btn"
                      title="Archive alert"
                      onClick={() => handleToggleResolve(item.id)}
                    >
                      <Archive size={13} />
                    </button>
                    <button
                      type="button"
                      className="delete-btn"
                      title="Delete alert"
                      onClick={() => handleDeleteMemo(item.id)}
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* 3. Flat Events */}
        <section className="card hover-lift">
          <div className="card-header-row">
            <h3>
              <span className="icon-box icon-box-terracotta">
                <Calendar size={17} />
              </span>
              Events
            </h3>
            <span className="badge badge-info">{events.length} upcoming</span>
          </div>

          {events.length === 0 ? (
            <div className="empty-state">
              <Calendar size={24} className="muted" />
              <p>No upcoming dinners or apartment events.</p>
            </div>
          ) : (
            <ul className="memo-list">
              {events.map((item) => (
                <li key={item.id} className="memo-item item-slide">
                  <div>
                    <span className="badge badge-info">{item.event_date || "TBD"}</span>{" "}
                    <strong>{item.title}</strong>
                    {item.details && <p className="memo-details">{item.details}</p>}
                    <small className="muted">Organized by {item.author_name}</small>
                  </div>
                  <div className="item-actions">
                    <button
                      type="button"
                      className="archive-btn"
                      title="Archive event"
                      onClick={() => handleToggleResolve(item.id)}
                    >
                      <Archive size={13} />
                    </button>
                    <button
                      type="button"
                      className="delete-btn"
                      title="Delete event"
                      onClick={() => handleDeleteMemo(item.id)}
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* 4. House Notices */}
        <section className="card hover-lift">
          <div className="card-header-row">
            <h3>
              <span className="icon-box icon-box-terracotta">
                <Megaphone size={17} />
              </span>
              House Notices
            </h3>
            <span className="badge">{infoMemos.length} pinned</span>
          </div>

          {infoMemos.length === 0 ? (
            <div className="empty-state">
              <Info size={24} className="muted" />
              <p>No active house notices or maintenance alerts.</p>
            </div>
          ) : (
            <ul className="memo-list">
              {infoMemos.map((item) => (
                <li key={item.id} className="memo-item item-slide">
                  <div>
                    {item.event_date && (
                      <>
                        <span className="badge badge-info">{item.event_date}</span>{" "}
                      </>
                    )}
                    <strong>{item.title}</strong>
                    {item.details && <p className="memo-details">{item.details}</p>}
                    <small className="muted">Posted by {item.author_name}</small>
                  </div>
                  <div className="item-actions">
                    <button
                      type="button"
                      className="archive-btn"
                      title="Archive notice"
                      onClick={() => handleToggleResolve(item.id)}
                    >
                      <Archive size={13} />
                    </button>
                    <button
                      type="button"
                      className="delete-btn"
                      title="Delete notice"
                      onClick={() => handleDeleteMemo(item.id)}
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {/* Collapsible Soft-Archive Drawer */}
      {archivedMemos.length > 0 && (
        <div className="card">
          <button
            type="button"
            className="archive-drawer-toggle"
            onClick={() => setShowArchived(!showArchived)}
          >
            <span style={{ display: "inline-flex", alignItems: "center", gap: "0.45rem" }}>
              <Archive size={16} />
              <span>
                {showArchived
                  ? "Hide Archived Memos"
                  : `Archived & Past Memos (${archivedMemos.length})`}
              </span>
            </span>
            {showArchived ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
          </button>

          {showArchived && (
            <ul className="memo-list fade-in" style={{ marginTop: "0.85rem" }}>
              {archivedMemos.map((item) => (
                <li key={item.id} className="memo-item muted">
                  <div>
                    {item.event_date && (
                      <>
                        <span className="badge">{item.event_date}</span>{" "}
                      </>
                    )}
                    <strong>{item.title}</strong>{" "}
                    <small>
                      ({typeLabel(item.memo_type)} · by {item.author_name})
                    </small>
                    {item.details && <p className="memo-details">{item.details}</p>}
                  </div>
                  <div className="item-actions">
                    {item.is_resolved && (
                      <button
                        type="button"
                        className="archive-btn"
                        onClick={() => handleToggleResolve(item.id)}
                      >
                        Restore
                      </button>
                    )}
                    <button
                      type="button"
                      className="delete-btn"
                      onClick={() => handleDeleteMemo(item.id)}
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}