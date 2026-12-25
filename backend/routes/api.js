import { Router } from "express";
import {
  requireAdmin,
  requireStaff,
  requireStudent,
  requireRoles,
  asyncRoute,
} from "../middleware/auth.js";
import * as p from "../controllers/portal.js";
import * as c from "../controllers/core.js";
const router = Router();
router.get("/health", asyncRoute(c.health));
router.post("/auth/admin/login", asyncRoute(c.login));
router.post("/auth/staff/login", asyncRoute(p.staffLogin));
router.post("/auth/student/login", asyncRoute(p.studentLogin));
router.get(
  "/membership-plans",
  requireRoles("admin", "staff"),
  asyncRoute(p.listMembershipPlans),
);
router.post(
  "/admin/membership-plans",
  requireAdmin,
  asyncRoute(p.saveMembershipPlan),
);
router.get(
  "/notifications",
  requireRoles("admin", "staff", "student"),
  asyncRoute(p.listNotifications),
);
router.post(
  "/admin/notifications",
  requireAdmin,
  asyncRoute(p.createNotification),
);
router.post(
  "/notifications/:id/read",
  requireRoles("admin", "staff", "student"),
  asyncRoute(p.markNotificationRead),
);
router.get(
  "/portal/staff/dashboard",
  requireStaff,
  asyncRoute(p.staffDashboard),
);
router.get(
  "/portal/student/dashboard",
  requireStudent,
  asyncRoute(p.studentDashboard),
);
router.post(
  "/portal/students/:id/access",
  requireRoles("admin", "staff"),
  asyncRoute(p.setStudentAccess),
);
router.post(
  "/portal/attendance/manual",
  requireStaff,
  asyncRoute(p.manualAttendance),
);
router.post(
  "/portal/memberships/renew",
  requireStaff,
  asyncRoute(p.renewMembership),
);
router.post(
  "/portal/payments/record",
  requireStaff,
  asyncRoute(p.recordPayment),
);
router.get(
  "/portal/student/receipts/:id",
  requireStudent,
  asyncRoute(p.studentReceipt),
);
router.get("/admin/staff", requireAdmin, asyncRoute(p.listStaff));
router.post("/admin/staff", requireAdmin, asyncRoute(p.createStaff));
router.patch("/admin/staff/:id", requireAdmin, asyncRoute(p.updateStaff));
router.get(
  "/students",
  requireRoles("admin", "staff"),
  asyncRoute(c.listStudents),
);
router.post(
  "/students",
  requireRoles("admin", "staff"),
  asyncRoute(c.createStudent),
);
router.put(
  "/students/:id",
  requireRoles("admin", "staff"),
  asyncRoute(c.updateStudent),
);
router.patch(
  "/students/:id/status",
  requireAdmin,
  asyncRoute(c.deactivateStudent),
);
router.get("/seats", asyncRoute(c.listSeats));
router.post("/seat-bookings", requireAdmin, asyncRoute(c.createSeatBooking));
router.get(
  "/lockers",
  requireRoles("admin", "staff"),
  asyncRoute(c.listLockers),
);
router.post("/lockers", requireAdmin, asyncRoute(c.createLocker));
router.post(
  "/locker-bookings",
  requireAdmin,
  asyncRoute(c.createLockerBooking),
);
router.post(
  "/payments/razorpay/order",
  requireRoles("admin", "staff"),
  asyncRoute(c.createRazorpayOrder),
);
router.post(
  "/payments/razorpay/verify",
  requireRoles("admin", "staff"),
  asyncRoute(c.verifyRazorpayPayment),
);
router.post(
  "/payments/manual",
  requireRoles("admin", "staff"),
  asyncRoute(c.recordManualPayment),
);
router.post(
  "/payments/cash",
  requireRoles("admin", "staff"),
  asyncRoute(c.recordCashPayment),
);
router.post(
  "/payments/manual/verify",
  requireAdmin,
  asyncRoute(c.verifyCashPayment),
);
router.post(
  "/payments/cash/verify",
  requireAdmin,
  asyncRoute(c.verifyCashPayment),
);
router.get(
  "/payments",
  requireRoles("admin", "staff"),
  asyncRoute(c.listPayments),
);
router.get(
  "/pending-bookings",
  requireRoles("admin", "staff"),
  asyncRoute(c.listPendingBookings),
);
router.get(
  "/memberships",
  requireRoles("admin", "staff"),
  asyncRoute(c.listMemberships),
);
router.post("/attendance/otp", asyncRoute(c.requestAttendanceOtp));
router.post("/attendance/mark", asyncRoute(c.markAttendance));
router.get(
  "/attendance/history",
  requireRoles("admin", "staff"),
  asyncRoute(c.attendanceHistory),
);
router.get(
  "/attendance/qr",
  requireRoles("admin", "staff"),
  asyncRoute(c.getAttendanceQr),
);
router.get("/dashboard", requireAdmin, asyncRoute(c.dashboard));
export default router;
