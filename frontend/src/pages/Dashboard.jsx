import { useAuth } from "../context/AuthContext";

export default function Dashboard() {
  const { user, apartment } = useAuth();
  return (
    <div>
      <h2>Dashboard — {apartment?.name}</h2>
      <p>Logged in as <strong>{user?.name}</strong> ({user?.is_admin ? "Admin" : "Member"})</p>
      <p>Invite Code: <code>{apartment?.invite_code}</code></p>
    </div>
  );
}