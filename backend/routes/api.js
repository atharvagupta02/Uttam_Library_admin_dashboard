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
import * as imp from "../controllers/studentImport.js";
import * as rep from "../controllers/reports.js";
import rateLimit from "express-rate-limit";
import { getStudentPhoto, saveStudentPhoto } from "../controllers/photos.js";
const router = Router();
// QR attendance is public, so limit wrong-password guessing per mobile number (not per IP:
// all students may share the library Wi-Fi). Successful scans do not count.
const attendanceLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 8,
  skipSuccessfulRequests: true,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) =>
    "att:" +
    String((req.body && req.body.phone) || "")
      .replace(/\D/g, "")
      .slice(-10),
  message: {
    message:
      "Too many wrong attempts for this mobile number. Try again in 15 minutes or ask the library desk.",
  },
});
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
  "/portal/memberships/:id/cancel",
  requireRoles("admin", "staff"),
  asyncRoute(p.cancelUnpaidMembership),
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
router.post(
  "/students/import/preview",
  requireAdmin,
  asyncRoute(imp.previewStudentImport),
);
router.post("/students/import", requireAdmin, asyncRoute(imp.importStudents));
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
router.get(
  "/students/:id/photo",
  requireRoles("admin", "staff"),
  asyncRoute(getStudentPhoto),
);
router.put(
  "/students/:id/photo",
  requireRoles("admin", "staff"),
  asyncRoute(saveStudentPhoto),
);
router.patch(
  "/students/:id/status",
  requireAdmin,
  asyncRoute(c.deactivateStudent),
);
router.get(
  "/seats/availability",
  requireRoles("admin", "staff"),
  asyncRoute(c.seatAvailability),
);
router.get("/seats", requireRoles("admin", "staff"), asyncRoute(c.listSeats));
router.post("/seat-bookings", requireAdmin, asyncRoute(c.createSeatBooking));
router.post(
  "/seat-bookings/:id/cancel",
  requireAdmin,
  asyncRoute(c.cancelSeatBooking),
);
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
router.post(
  "/attendance/mark",
  attendanceLimiter,
  asyncRoute(c.markAttendance),
);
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
router.get("/admin/ledger", requireAdmin, asyncRoute(rep.getLedger));
router.post("/admin/ledger", requireAdmin, asyncRoute(rep.createEntry));
router.put("/admin/ledger/:id", requireAdmin, asyncRoute(rep.updateEntry));
router.delete("/admin/ledger/:id", requireAdmin, asyncRoute(rep.deleteEntry));
router.put(
  "/admin/reconciliation",
  requireAdmin,
  asyncRoute(rep.saveReconciliation),
);
export default router;
