import { BrowserRouter, Routes, Route, NavLink, Navigate } from "react-router-dom";
import { AuthProvider, useAuth } from "./context/AuthContext";
import AuthPage from "./pages/AuthPage";
import Dashboard from "./pages/Dashboard";
import Treasury from "./pages/Treasury";
import BulletinBoard from "./pages/BulletinBoard";
import RentTracker from "./pages/RentTracker";
import UserProfile from "./pages/UserProfile";
import AdminCentre from "./pages/AdminCentre";

function AppShell() {
  const { user, apartment, logout } = useAuth();

  // Block access to app screens until logged in, in an apartment, and rules accepted
  if (!user || !user.apartment_id || !user.rules_accepted) {
    return <AuthPage />;
  }

  return (
    <BrowserRouter>
      <div className="app-layout">
        <nav className="sidebar">
          <h2>Kubo</h2>
          <small>{apartment?.name}</small>

          <NavLink to="/">Dashboard</NavLink>
          <NavLink to="/treasury">Treasury</NavLink>
          <NavLink to="/bulletin">Bulletin Board</NavLink>
          <NavLink to="/rent">Rent Tracker</NavLink>
          <NavLink to="/user">User Profile</NavLink>
          {user.is_admin && <NavLink to="/admin">Admin Centre</NavLink>}

          <button onClick={logout} className="logout-btn">Logout ({user.name})</button>
        </nav>

        <main className="main-content">
          <Routes>
            <Route path="/" element={<Dashboard />} />
            <Route path="/treasury" element={<Treasury />} />
            <Route path="/bulletin" element={<BulletinBoard />} />
            <Route path="/rent" element={<RentTracker />} />
            <Route path="/user" element={<UserProfile />} />
            <Route
              path="/admin"
              element={user.is_admin ? <AdminCentre /> : <Navigate to="/" />}
            />
          </Routes>
        </main>
      </div>
    </BrowserRouter>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <AppShell />
    </AuthProvider>
  );
}