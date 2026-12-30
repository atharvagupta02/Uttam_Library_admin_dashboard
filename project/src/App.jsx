import React from "react";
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
import MembershipPlans from "./Component/MembershipPlans.jsx";
import Payments from "./Component/Payments.jsx";
import Reports from "./Component/Reports.jsx";
import Attendance from "./Component/Attendance.jsx";
import Lockers from "./Component/Lockers.jsx";
import StaffPortal from "./Component/StaffPortal.jsx";
import StudentPortal from "./Component/StudentPortal.jsx";
import StaffManagement from "./Component/StaffManagement.jsx";
import Notifications from "./Component/Notifications.jsx";
import UnifiedLogin from "./Component/UnifiedLogin.jsx";
import {
  clearAdminToken,
  clearPortalToken,
  getAdminToken,
  getPortalToken,
  isTokenValid,
} from "./services/api";

function AdminLayout() {
  const location = useLocation();
  const token = getAdminToken();
  if (!isTokenValid(token, "admin")) {
    clearAdminToken();
    return (
      <Navigate
        to="/"
        replace
        state={{ selectedRole: "admin", from: location }}
      />
    );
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

function RoleRoute({ role, children }) {
  const token = getPortalToken();
  if (!isTokenValid(token, role)) {
    clearPortalToken();
    return <Navigate to="/" replace state={{ selectedRole: role }} />;
  }
  return children;
}

// Admin sees it inside the sidebar layout; staff see it as its own page.
function PlansRoute() {
  if (isTokenValid(getAdminToken(), "admin")) return <AdminLayout />;
  return (
    <RoleRoute role="staff">
      <div className="min-h-screen bg-[#faf8f2]">
        <Outlet />
      </div>
    </RoleRoute>
  );
}

function EntryRoute() {
  const admin = getAdminToken();
  const portal = getPortalToken();
  if (isTokenValid(admin, "admin")) return <Navigate to="/admin" replace />;
  if (isTokenValid(portal, "staff")) return <Navigate to="/staff" replace />;
  if (isTokenValid(portal, "student"))
    return <Navigate to="/student-portal" replace />;
  if (admin) clearAdminToken();
  if (portal) clearPortalToken();
  return <UnifiedLogin />;
}

function LegacyLoginRoute() {
  return <Navigate to="/" replace />;
}

function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<EntryRoute />} />
      <Route path="/admin-login" element={<LegacyLoginRoute role="admin" />} />
      <Route path="/staff-login" element={<LegacyLoginRoute role="staff" />} />
      <Route
        path="/student-login"
        element={<LegacyLoginRoute role="student" />}
      />
      <Route
        path="/staff"
        element={
          <RoleRoute role="staff">
            <StaffPortal />
          </RoleRoute>
        }
      />
      <Route
        path="/student-portal"
        element={
          <RoleRoute role="student">
            <StudentPortal />
          </RoleRoute>
        }
      />
      <Route path="/attendance/scan" element={<Attendance />} />
      <Route element={<PlansRoute />}>
        <Route path="/membership-plans" element={<MembershipPlans />} />
      </Route>
      <Route element={<AdminLayout />}>
        <Route path="/admin" element={<Home />} />
        <Route path="/student" element={<Student />} />
        <Route path="/Seat" element={<Seat />} />
        <Route path="/Payments" element={<Payments />} />
        <Route path="/Membership" element={<Membership />} />
        <Route path="/Reports" element={<Reports />} />
        <Route path="/attendance" element={<Attendance />} />
        <Route path="/lockers" element={<Lockers />} />
        <Route path="/staff-management" element={<StaffManagement />} />
        <Route path="/notifications" element={<Notifications />} />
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
