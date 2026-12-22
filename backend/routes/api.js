import { Router } from "express";
import { requireAdmin, asyncRoute } from "../middleware/auth.js";
import * as c from "../controllers/core.js";
const router = Router();
router.get("/health", asyncRoute(c.health));
router.post("/auth/admin/login", asyncRoute(c.login));
router.get("/students", requireAdmin, asyncRoute(c.listStudents));
router.post("/students", requireAdmin, asyncRoute(c.createStudent));
router.put("/students/:id", requireAdmin, asyncRoute(c.updateStudent));
router.patch(
  "/students/:id/status",
  requireAdmin,
  asyncRoute(c.deactivateStudent),
);
router.get("/seats", asyncRoute(c.listSeats));
router.post("/seat-bookings", requireAdmin, asyncRoute(c.createSeatBooking));
router.get("/lockers", requireAdmin, asyncRoute(c.listLockers));
router.post("/lockers", requireAdmin, asyncRoute(c.createLocker));
router.post(
  "/locker-bookings",
  requireAdmin,
  asyncRoute(c.createLockerBooking),
);
router.post(
  "/payments/razorpay/order",
  requireAdmin,
  asyncRoute(c.createRazorpayOrder),
);
router.post(
  "/payments/razorpay/verify",
  requireAdmin,
  asyncRoute(c.verifyRazorpayPayment),
);
router.post("/payments/cash", requireAdmin, asyncRoute(c.recordCashPayment));
router.post(
  "/payments/cash/verify",
  requireAdmin,
  asyncRoute(c.verifyCashPayment),
);
router.get("/payments", requireAdmin, asyncRoute(c.listPayments));
router.get("/memberships", requireAdmin, asyncRoute(c.listMemberships));
router.post("/attendance/otp", asyncRoute(c.requestAttendanceOtp));
router.post("/attendance/mark", asyncRoute(c.markAttendance));
router.get(
  "/attendance/history",
  requireAdmin,
  asyncRoute(c.attendanceHistory),
);
router.get("/attendance/qr", requireAdmin, asyncRoute(c.getAttendanceQr));
router.get("/dashboard", requireAdmin, asyncRoute(c.dashboard));
export default router;
