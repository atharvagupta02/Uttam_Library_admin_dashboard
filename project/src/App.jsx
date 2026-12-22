import React, { useEffect } from "react";
import {
  BrowserRouter as Router,
  Navigate,
  Outlet,
  Route,
  Routes,
  useLocation,
} from "react-router-dom";

import Navbar from "./Component/navbar.jsx";
import Home from "./Component/Home";
import Student from "./Component/student";
import Seat from "./Component/Seat.jsx";
import Membership from "./Component/Membership.jsx";
import Payments from "./Component/Payments.jsx";
import Reports from "./Component/Reports.jsx";
import Attendance from "./Component/Attendance.jsx";
import Lockers from "./Component/Lockers.jsx";
import AdminLogin from "./Component/AdminLogin.jsx";
import { clearAdminToken, getAdminToken } from "./services/api";

function ProtectedLayout() {
  const location = useLocation();

  useEffect(() => {
    const checkSession = () => {
      if (!getAdminToken()) {
        clearAdminToken();
        window.location.replace("/admin-login");
      }
    };

    checkSession();
    const interval = window.setInterval(checkSession, 15000);
    return () => window.clearInterval(interval);
  }, []);

  if (!getAdminToken()) {
    return <Navigate to="/admin-login" replace state={{ from: location }} />;
  }

  return (
    <div className="min-h-screen bg-[#faf8f2]">
      <Navbar />
      <main className="pt-16 lg:pt-0 lg:pl-[260px]">
        <div className="p-4 md:p-6">
          <Outlet />
        </div>
      </main>
    </div>
  );
}

function LoginRoute() {
  return getAdminToken() ? <Navigate to="/" replace /> : <AdminLogin />;
}

function AppRoutes() {
  return (
    <Routes>
      <Route path="/admin-login" element={<LoginRoute />} />

      <Route path="/attendance/scan" element={<Attendance />} />

      <Route element={<ProtectedLayout />}>
        <Route path="/" element={<Home />} />
        <Route path="/student" element={<Student />} />
        <Route path="/Seat" element={<Seat />} />
        <Route path="/Payments" element={<Payments />} />
        <Route path="/Membership" element={<Membership />} />
        <Route path="/Reports" element={<Reports />} />
        <Route path="/attendance" element={<Attendance />} />
        <Route path="/lockers" element={<Lockers />} />
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

export default function App() {
  return (
    <Router>
      <AppRoutes />
    </Router>
  );
}
