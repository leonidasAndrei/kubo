import { useEffect, useState } from "react";
import { apiGet, apiPost, apiPatch, apiDelete } from "../api/client";
import { useAuth } from "../context/AuthContext";

export default function BulletinBoard() {
  const { user, apartment } = useAuth();
  const [memos, setMemos] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [showArchived, setShowArchived] = useState(false);

  // New memo form state
  const [memoType, setMemoType] = useState("info");
  const [title, setTitle] = useState("");
  const [details, setDetails] = useState("");
  const [eventDate, setEventDate] = useState("");

  const fetchMemos = async () => {
    try {
      const data = await apiGet(`/bulletin/${apartment.id}`);
      setMemos(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (apartment?.id) fetchMemos();
  }, [apartment?.id]);

  const handleCreate = async (e) => {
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

  // Used both for checking off shopping items AND manually archiving/unarchiving memos
  const handleToggleResolve = async (memoId) => {
    try {
      const updated = await apiPatch(`/bulletin/${memoId}/toggle`);
      setMemos(memos.map((m) => (m.id === memoId ? updated : m)));
    } catch (err) {
      setError(err.message);
    }
  };

  const handleDelete = async (memoId) => {
    try {
      await apiDelete(`/bulletin/${memoId}`);
      setMemos(memos.filter((m) => m.id !== memoId));
    } catch (err) {
      setError(err.message);
    }
  };

  // Local-timezone ISO date string for 3 days ago
  const cutoffDate = new Date();
  cutoffDate.setDate(cutoffDate.getDate() - 3);
  const cutoffStr = [
    cutoffDate.getFullYear(),
    String(cutoffDate.getMonth() + 1).padStart(2, "0"),
    String(cutoffDate.getDate()).padStart(2, "0"),
  ].join("-");

  // Archived if manually archived (is_resolved) OR dated more than 3 days ago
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
      <h2>Bulletin Board</h2>
      {error && <p className="error-msg">{error}</p>}

      {/* Post New Memo Form */}
      <form onSubmit={handleCreate} className="card composer-form">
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

      {/* 2x2 Grid for Active Board Sections */}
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
                  title="Delete"
                  onClick={() => handleDelete(item.id)}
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
                    title="Archive memo"
                    onClick={() => handleToggleResolve(item.id)}
                  >
                    Archive
                  </button>
                  <button
                    type="button"
                    className="delete-btn"
                    title="Delete"
                    onClick={() => handleDelete(item.id)}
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
                    title="Archive event"
                    onClick={() => handleToggleResolve(item.id)}
                  >
                    Archive
                  </button>
                  <button
                    type="button"
                    className="delete-btn"
                    title="Delete"
                    onClick={() => handleDelete(item.id)}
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
                    title="Archive info"
                    onClick={() => handleToggleResolve(item.id)}
                  >
                    Archive
                  </button>
                  <button
                    type="button"
                    className="delete-btn"
                    title="Delete"
                    onClick={() => handleDelete(item.id)}
                  >
                    Delete
                  </button>
                </div>
              </li>
            ))}
          </ul>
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
                      title="Delete permanently"
                      onClick={() => handleDelete(item.id)}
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