import { createContext, useContext, useState } from "react";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    const saved = localStorage.getItem("kubo_user");
    return saved ? JSON.parse(saved) : null;
  });

  const [apartment, setApartment] = useState(() => {
    const saved = localStorage.getItem("kubo_apartment");
    return saved ? JSON.parse(saved) : null;
  });

  const saveSession = (userData, aptData = apartment) => {
    setUser(userData);
    localStorage.setItem("kubo_user", JSON.stringify(userData));

    if (aptData !== undefined) {
      setApartment(aptData);
      if (aptData) {
        localStorage.setItem("kubo_apartment", JSON.stringify(aptData));
      } else {
        localStorage.removeItem("kubo_apartment");
      }
    }
  };

  const logout = () => {
    setUser(null);
    setApartment(null);
    localStorage.removeItem("kubo_user");
    localStorage.removeItem("kubo_apartment");
  };

  return (
    <AuthContext.Provider value={{ user, apartment, saveSession, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}