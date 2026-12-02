import { useEffect, useState } from "react";
import { apiGet, apiPost, apiPatch, apiDelete } from "../api/client";
import { useAuth } from "../context/AuthContext";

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
  const [feedback, setFeedback] = useState("");
  const [error, setError] = useState("");
  const [showArchived, setShowArchived] = useState(false);

  // New memo form state
  const [memoType, setMemoType] = useState("info");
  const [title, setTitle] = useState("");
  const [details, setDetails] = useState("");
  const [eventDate, setEventDate] = useState("");

  // New chore form state
  const [choreTitle, setChoreTitle] = useState("");
  const [chorePoints, setChorePoints] = useState(5);
  const [choreFrequency, setChoreFrequency] = useState("Weekly");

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
      fetchBoardData();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleCompleteChore = async (choreId) => {
    setError("");
    setFeedback("");
    try {
      const res = await apiPost(`/chores/${choreId}/complete`, {
        user_id: user.id,
      });
      saveSession(res.user, apartment);
      setFeedback(res.message);
      fetchBoardData();
    } catch (err) {
      setError(err.message);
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
    setFeedback("");
    try {
      const res = await apiPatch(`/chores/${apartment.id}/slacker-settings`, {
        admin_id: user.id,
        slacker_tax_enabled: enabled,
      });
      saveSession(user, { ...apartment, slacker_tax_enabled: res.slacker_tax_enabled });
      setFeedback(enabled ? "Slacker Tax enabled." : "Slacker Tax turned off.");
      fetchBoardData();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleUpdateSlackerRate = async (e) => {
    e.preventDefault();
    setError("");
    setFeedback("");
    try {
      const res = await apiPatch(`/chores/${apartment.id}/slacker-settings`, {
        admin_id: user.id,
        slacker_point_value: Number(slackerRateInput),
      });
      saveSession(user, { ...apartment, slacker_point_value: res.slacker_point_value });
      setFeedback(`Updated Slacker Tax rate to €${Number(res.slacker_point_value).toFixed(2)} per point.`);
      fetchBoardData();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleResetCycle = async () => {
    if (!window.confirm("Reset everyone's chore points to 0 for a new cycle?")) return;
    setError("");
    setFeedback("");
    try {
      await apiPost(`/chores/${apartment.id}/reset`, { admin_id: user.id });
      saveSession({ ...user, chore_points: 0 }, apartment);
      setFeedback("Chore cycle reset to 0 points.");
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
  const guestAlerts = memos.filter((m) => m.memo_type === "guest_alert" && !isArchived(m));
  const events = memos
    .filter((m) => m.memo_type === "event" && !isArchived(m))
    .sort((a, b) => (a.event_date || "").localeCompare(b.event_date || ""));
  const infoMemos = memos.filter((m) => m.memo_type === "info" && !isArchived(m));
  const archivedMemos = memos.filter(isArchived);

  const typeLabel = (type) => {
    if (type === "guest_alert") return "Guest Alert";
    if (type === "event") return "Event";
    return "Info";
  };

  if (loading) return <p>Loading Bulletin Board...</p>;

  return (
    <div>
      <h2>Bulletin Board & Chores</h2>
      {error && <p className="error-msg">{error}</p>}
      {feedback && <p className="badge badge-info">{feedback}</p>}

      {/* Post New Memo Form */}
      <form onSubmit={handleCreateMemo} className="card composer-form">
        <h3>Post to Board</h3>
        <div className="form-row">
          <select value={memoType} onChange={(e) => setMemoType(e.target.value)}>
            <option value="info">Information</option>
            <option value="shopping">Shopping List</option>
            <option value="guest_alert">Guest Alert</option>
            <option value="event">Event</option>
          </select>

          <input
            type="text"
            placeholder={
              memoType === "shopping"
                ? "Item name (e.g. Paper towels)"
                : "Title..."
            }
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
                  : "Date"
              }
              value={eventDate}
              onChange={(e) => setEventDate(e.target.value)}
              required={memoType === "guest_alert" || memoType === "event"}
            />
          )}

          <button type="submit">Post</button>
        </div>

        {memoType !== "shopping" && (
          <input
            type="text"
            placeholder="Optional extra details..."
            value={details}
            onChange={(e) => setDetails(e.target.value)}
          />
        )}
      </form>

      {/* Main Grid: 4 Memo Cards + Chores + Leaderboard */}
      <div className="board-grid">
        {/* 1. Shopping List */}
        <section className="card">
          <h3>Shopping List</h3>
          {shoppingItems.length === 0 && <p className="muted">Nothing needed right now.</p>}
          <ul className="memo-list">
            {shoppingItems.map((item) => (
              <li key={item.id} className="memo-item">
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
                  onClick={() => handleDeleteMemo(item.id)}
                >
                  Delete
                </button>
              </li>
            ))}
          </ul>
        </section>

        {/* 2. Guest Alerts */}
        <section className="card">
          <h3>Guest Alerts</h3>
          {guestAlerts.length === 0 && <p className="muted">No upcoming guests.</p>}
          <ul className="memo-list">
            {guestAlerts.map((item) => (
              <li key={item.id} className="memo-item">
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
                    onClick={() => handleToggleResolve(item.id)}
                  >
                    Archive
                  </button>
                  <button
                    type="button"
                    className="delete-btn"
                    onClick={() => handleDeleteMemo(item.id)}
                  >
                    Delete
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </section>

        {/* 3. Events Calendar */}
        <section className="card">
          <h3>Events Calendar</h3>
          {events.length === 0 && <p className="muted">No scheduled events.</p>}
          <ul className="memo-list">
            {events.map((item) => (
              <li key={item.id} className="memo-item">
                <div>
                  <span className="badge badge-info">{item.event_date || "TBD"}</span>{" "}
                  <strong>{item.title}</strong>
                  {item.details && <p className="memo-details">{item.details}</p>}
                  <small className="muted">By {item.author_name}</small>
                </div>
                <div className="item-actions">
                  <button
                    type="button"
                    className="archive-btn"
                    onClick={() => handleToggleResolve(item.id)}
                  >
                    Archive
                  </button>
                  <button
                    type="button"
                    className="delete-btn"
                    onClick={() => handleDeleteMemo(item.id)}
                  >
                    Delete
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </section>

        {/* 4. General Information */}
        <section className="card">
          <h3>House Information</h3>
          {infoMemos.length === 0 && <p className="muted">No announcements.</p>}
          <ul className="memo-list">
            {infoMemos.map((item) => (
              <li key={item.id} className="memo-item">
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
                    onClick={() => handleToggleResolve(item.id)}
                  >
                    Archive
                  </button>
                  <button
                    type="button"
                    className="delete-btn"
                    onClick={() => handleDeleteMemo(item.id)}
                  >
                    Delete
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </section>

        {/* 5. Chores & Task Board */}
        <section className="card">
          <h3>Chores Board</h3>
          <form onSubmit={handleCreateChore} className="form-row" style={{ marginBottom: "0.75rem" }}>
            <input
              type="text"
              placeholder="New chore (e.g. Clean oven)"
              value={choreTitle}
              onChange={(e) => setChoreTitle(e.target.value)}
              required
            />
            <input
              type="number"
              min="1"
              max="100"
              value={chorePoints}
              onChange={(e) => setChorePoints(e.target.value)}
              style={{ width: "65px" }}
              title="Points"
              required
            />
            <select value={choreFrequency} onChange={(e) => setChoreFrequency(e.target.value)}>
              <option value="Weekly">Weekly</option>
              <option value="Tue & Fri">Tue & Fri</option>
              <option value="As needed">As needed</option>
            </select>
            <button type="submit">Add</button>
          </form>

          {choresData.chores.length === 0 && <p className="muted">No chores defined yet.</p>}
          <ul className="memo-list">
            {choresData.chores.map((chore) => (
              <li key={chore.id} className="memo-item">
                <div>
                  <strong>{chore.title}</strong>{" "}
                  <span className="badge badge-info">+{chore.points} pts</span>
                  <br />
                  <small className="muted">{chore.frequency}</small>
                </div>
                <div className="item-actions">
                  <button
                    type="button"
                    className="archive-btn"
                    onClick={() => handleCompleteChore(chore.id)}
                  >
                    Done
                  </button>
                  <button
                    type="button"
                    className="delete-btn"
                    onClick={() => handleDeleteChore(chore.id)}
                  >
                    Delete
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </section>

        {/* 6. Chore Leaderboard & Optional Slacker Tax */}
        <section className="card">
          <div className="form-row" style={{ justifyContent: "space-between", alignItems: "center" }}>
            <h3>Chore Standings</h3>
            {user.is_admin && (
              <button type="button" className="archive-btn" onClick={handleResetCycle}>
                Reset Cycle
              </button>
            )}
          </div>

          <p className="muted">
            Active Avg: <strong>{choresData.average_points} pts</strong>
            {choresData.slacker_tax_enabled
              ? ` · Slacker Tax: €${Number(choresData.slacker_point_value).toFixed(2)}/pt below avg`
              : " · Slacker Tax: Off"}
          </p>

          {/* Admin-only Slacker Tax Toggle & Rate Control */}
          {user.is_admin && (
            <div style={{ marginBottom: "0.75rem" }}>
              <label style={{ display: "block", marginBottom: "0.4rem" }}>
                <input
                  type="checkbox"
                  checked={choresData.slacker_tax_enabled}
                  onChange={(e) => handleToggleSlackerTax(e.target.checked)}
                />{" "}
                <strong>Enable Slacker Tax (€ penalty for falling below average)</strong>
              </label>

              {choresData.slacker_tax_enabled && (
                <form
                  onSubmit={handleUpdateSlackerRate}
                  className="form-row"
                  style={{ alignItems: "center" }}
                >
                  <label>
                    <small><strong>Point Value (€/pt):</strong></small>
                  </label>
                  <input
                    type="number"
                    step="0.05"
                    min="0"
                    value={slackerRateInput}
                    onChange={(e) => setSlackerRateInput(e.target.value)}
                    style={{ width: "85px" }}
                    required
                  />
                  <button type="submit" className="archive-btn">
                    Save Rate
                  </button>
                </form>
              )}
            </div>
          )}

          <ul className="memo-list">
            {choresData.leaderboard.map((entry) => (
              <li key={entry.user_id} className="memo-item">
                <div>
                  <strong>{entry.name}</strong> — {entry.chore_points} pts
                  {entry.is_out_of_town && <span className="muted"> (Out of Town — Exempt)</span>}
                </div>
                {choresData.slacker_tax_enabled && (
                  <div>
                    {entry.slacker_tax > 0 ? (
                      <span className="badge badge-warn">
                        Slacker Tax: €{entry.slacker_tax.toFixed(2)}
                      </span>
                    ) : (
                      <span className="badge badge-info">On Track</span>
                    )}
                  </div>
                )}
              </li>
            ))}
          </ul>

          {choresData.recent_logs.length > 0 && (
            <div style={{ marginTop: "0.75rem" }}>
              <small className="muted"><strong>Recent Activity:</strong></small>
              <ul className="memo-list">
                {choresData.recent_logs.slice(0, 5).map((log) => (
                  <li key={log.id} className="memo-item muted" style={{ padding: "0.3rem 0" }}>
                    <span>
                      <strong>{log.user_name}</strong> completed <em>{log.chore_title}</em> (+{log.points_earned} pts)
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>
      </div>

      {/* Collapsible Soft-Archive Drawer */}
      {archivedMemos.length > 0 && (
        <div className="card">
          <button
            type="button"
            className="link-btn"
            onClick={() => setShowArchived(!showArchived)}
          >
            {showArchived
              ? "Hide Archived Memos"
              : `Show Archived Memos (${archivedMemos.length})`}
          </button>

          {showArchived && (
            <ul className="memo-list" style={{ marginTop: "0.75rem" }}>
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
                        Unarchive
                      </button>
                    )}
                    <button
                      type="button"
                      className="delete-btn"
                      onClick={() => handleDeleteMemo(item.id)}
                    >
                      Delete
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