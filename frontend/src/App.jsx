import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { AuthProvider, useAuth } from "./context/AuthContext";
import Sidebar from "./components/Sidebar";
import AuthPage from "./pages/AuthPage";
import Dashboard from "./pages/Dashboard";
import Treasury from "./pages/Treasury";
import BulletinBoard from "./pages/BulletinBoard";
import RentTracker from "./pages/RentTracker";
import UserProfile from "./pages/UserProfile";
import AdminCentre from "./pages/AdminCentre";

function AppShell() {
  const { user } = useAuth();

  // Block access to app screens until logged in, in an apartment, and rules accepted
  if (!user || !user.apartment_id || !user.rules_accepted) {
    return <AuthPage />;
  }

  return (
    <BrowserRouter>
      <div className="app-layout">
        <Sidebar />

        <main className="main-content">
          <Routes>
            <Route path="/" element={<Dashboard />} />
            <Route path="/treasury" element={<Treasury />} />
            <Route path="/bulletin" element={<BulletinBoard />} />
            <Route path="/rent" element={<RentTracker />} />
            <Route path="/profile" element={<UserProfile />} />
            <Route path="/admin" element={<AdminCentre />} />
            <Route path="*" element={<Navigate to="/" replace />} />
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