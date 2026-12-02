import { useState } from "react";
import { apiPatch, apiPost } from "../api/client";
import { useAuth } from "../context/AuthContext";

export default function UserProfile() {
  const { user, apartment, saveSession } = useAuth();
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const handleToggleOutOfTown = async () => {
    setError("");
    setMessage("");
    try {
      const res = await apiPatch(`/user/${user.id}/out-of-town`);
      // Update user in context + sync member entry inside apartment object
      const updatedMembers = apartment.members.map((m) =>
        m.id === user.id ? res.user : m
      );
      saveSession(res.user, { ...apartment, members: updatedMembers });
      setMessage(
        res.user.is_out_of_town
          ? "Marked as Out of Town (excluded from variable splits)."
          : "Marked as Home / Active."
      );
    } catch (err) {
      setError(err.message);
    }
  };

  const handleLeaveApartment = async () => {
    if (!window.confirm("Are you sure you want to leave this apartment?")) return;
    setError("");
    try {
      const res = await apiPost(`/user/${user.id}/leave`);
      saveSession(res.user, null);
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <div>
      <h2>User Profile</h2>
      {error && <p className="error-msg">{error}</p>}
      {message && <p className="badge badge-info">{message}</p>}

      <div className="card">
        <h3>{user.name}</h3>
        <p><strong>Email:</strong> {user.email}</p>
        <p><strong>Role:</strong> {user.is_admin ? "Admin" : "Member"}</p>
        <p><strong>Room Rent Share:</strong> €{user.room_rent_share.toFixed(2)}</p>
        <p><strong>Chore Points:</strong> {user.chore_points} pts</p>
      </div>

      {/* Out of Town Toggle */}
      <div className="card">
        <h3>Availability Status</h3>
        <p className="muted">
          When marked <strong>Out of Town</strong>, you won&apos;t be charged for variable
          consumables (electricity, gas, groceries) while away.
        </p>
        <p>
          Current Status:{" "}
          <strong>{user.is_out_of_town ? "Out of Town" : "At Home"}</strong>
        </p>
        <button type="button" onClick={handleToggleOutOfTown}>
          {user.is_out_of_town ? "I'm Back Home" : "Set Out of Town"}
        </button>
      </div>

      {/* Leave Apartment */}
      <div className="card">
        <h3>Membership</h3>
        {user.is_admin ? (
          <p className="muted">
            You are the apartment Admin. Transfer Admin rights in the Admin Control
            Centre before leaving.
          </p>
        ) : (
          <button type="button" onClick={handleLeaveApartment}>
            Leave Apartment
          </button>
        )}
      </div>
    </div>
  );
}