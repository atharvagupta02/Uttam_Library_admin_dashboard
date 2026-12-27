import crypto from "node:crypto";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import QRCode from "qrcode";
import { pool, query } from "../config/db.js";
import {
  razorpayClient,
  verifyCheckoutSignature,
  verifyWebhookSignature,
} from "../services/razorpay.js";
import {
  normalizeVisitWindow,
  previousVisitWindow,
} from "../utils/visitWindow.js";

const today = () => new Date().toISOString().slice(0, 10);
const safePhone = (value) =>
  String(value || "")
    .replace(/\D/g, "")
    .slice(-10);
const shiftSegments = (shift) =>
  shift === "Full Day"
    ? ["morning", "afternoon"]
    : shift === "Morning"
      ? ["morning"]
      : shift === "Afternoon"
        ? ["afternoon"]
        : [];
const fail = (message, status = 400) =>
  Object.assign(new Error(message), { status });

export async function ensureMembershipSeatAvailable(
  conn,
  { seatId, plan, startDate, endDate },
) {
  if (!seatId) return;
  if (!["Morning", "Afternoon", "Full Day"].includes(plan))
    throw fail("Select a valid membership plan.");
  const [seat] = await conn.execute(
    "SELECT id FROM seats WHERE id=? AND is_active=1",
    [seatId],
  );
  if (!seat.length) throw fail("Selected seat is not available.", 404);
  const planConflict =
    plan === "Full Day"
      ? "plan IN ('Morning','Afternoon','Full Day')"
      : plan === "Morning"
        ? "plan IN ('Morning','Full Day')"
        : "plan IN ('Afternoon','Full Day')";
  const [memberships] = await conn.execute(
    `SELECT id FROM memberships WHERE seat_id=? AND status='active' AND start_date<=? AND end_date>=? AND ${planConflict} LIMIT 1`,
    [seatId, endDate, startDate],
  );
  if (memberships.length)
    throw fail(
      "This seat is already assigned for an overlapping membership period.",
      409,
    );
  const bookingConflict =
    plan === "Full Day"
      ? "shift IN ('Morning','Afternoon','Full Day')"
      : plan === "Morning"
        ? "shift IN ('Morning','Full Day')"
        : "shift IN ('Afternoon','Full Day')";
  const [bookings] = await conn.execute(
    `SELECT id FROM seat_bookings WHERE seat_id=? AND status='confirmed' AND start_date<=? AND end_date>=? AND ${bookingConflict} LIMIT 1`,
    [seatId, endDate, startDate],
  );
  if (bookings.length)
    throw fail("This seat is already booked for the selected period.", 409);
}

export async function health(req, res) {
  await query("SELECT 1 AS ok");
  res.json({
    status: "ok",
    database: "connected",
    service: "Uttam Library API",
  });
}

export async function login(req, res) {
  const username = String(req.body.username || "").trim();
  const password = String(req.body.password || "");
  const rows = await query(
    "SELECT id, username, password_hash, name FROM admins WHERE username = ? AND is_active = 1 LIMIT 1",
    [username],
  );
  if (!rows.length || !(await bcrypt.compare(password, rows[0].password_hash)))
    throw fail("Invalid username or password.", 401);
  const admin = rows[0];
  const token = jwt.sign(
    { id: admin.id, username: admin.username, name: admin.name, role: "admin" },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRES_IN || "12h" },
  );
  res.json({
    token,
    admin: { id: admin.id, username: admin.username, name: admin.name },
  });
}

export async function listStudents(req, res) {
  const rows = await query(`
    SELECT s.*, m.plan, m.seat_id, m.start_date, m.end_date, m.fee, m.visit_from, m.visit_to,
      CASE WHEN sa.student_id IS NULL THEN 0 ELSE 1 END AS portal_enabled
    FROM students s
    LEFT JOIN memberships m ON m.id = (
      SELECT id FROM memberships WHERE student_id=s.id ORDER BY id DESC LIMIT 1
    )
    LEFT JOIN student_accounts sa ON sa.student_id=s.id
    ORDER BY s.id DESC
  `);
  res.json(rows);
}
export async function createStudent(req, res) {
  const {
    name,
    phone,
    address = "",
    joined = today(),
    plan = "Full Day",
    seatId = null,
    startDate = today(),
    endDate,
    fee = 0,
    visitFrom = null,
    visitTo = null,
  } = req.body;
  if (
    !String(name || "").trim() ||
    !/^\d{10}$/.test(safePhone(phone)) ||
    !endDate
  )
    throw fail(
      "Name, valid 10-digit phone and membership end date are required.",
    );
  const visit = normalizeVisitWindow(plan, visitFrom, visitTo);
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    await ensureMembershipSeatAvailable(conn, {
      seatId,
      plan,
      startDate,
      endDate,
    });
    const [r] = await conn.execute(
      "INSERT INTO students (name, phone, address, joined_on) VALUES (?,?,?,?)",
      [name.trim(), safePhone(phone), address, joined],
    );
    await conn.execute(
      "INSERT INTO memberships (student_id, plan, seat_id, start_date, end_date, fee, status, visit_from, visit_to) VALUES (?,?,?,?,?,?,?,?,?)",
      [
        r.insertId,
        plan,
        seatId,
        startDate,
        endDate,
        Number(fee),
        "active",
        visit.from,
        visit.to,
      ],
    );
    await conn.commit();
    res.status(201).json({ id: r.insertId, message: "Student created." });
  } catch (e) {
    await conn.rollback();
    if (e.code === "ER_DUP_ENTRY")
      throw fail("This mobile number is already registered.", 409);
    throw e;
  } finally {
    conn.release();
  }
}
export async function updateStudent(req, res) {
  const {
    name,
    phone,
    address,
    isActive,
    plan,
    seatId,
    startDate,
    endDate,
    fee,
    visitFrom,
    visitTo,
  } = req.body;
  const visitGiven = visitFrom !== undefined || visitTo !== undefined;
  const visitPlan = plan || "Full Day";
  const givenVisit = visitGiven
    ? normalizeVisitWindow(visitPlan, visitFrom, visitTo)
    : null;
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    await conn.execute(
      "UPDATE students SET name=COALESCE(?,name), phone=COALESCE(?,phone), address=COALESCE(?,address), is_active=COALESCE(?,is_active) WHERE id=?",
      [
        name ?? null,
        phone ? safePhone(phone) : null,
        address ?? null,
        isActive ?? null,
        req.params.id,
      ],
    );
    if (
      plan ||
      seatId !== undefined ||
      startDate ||
      endDate ||
      fee !== undefined
    ) {
      await ensureMembershipSeatAvailable(conn, {
        seatId: seatId ?? null,
        plan: plan || "Full Day",
        startDate: startDate || today(),
        endDate: endDate || today(),
      });
      const visit =
        givenVisit ||
        (await previousVisitWindow(conn, req.params.id, visitPlan));
      await conn.execute(
        "INSERT INTO memberships (student_id,plan,seat_id,start_date,end_date,fee,status,visit_from,visit_to) VALUES (?,?,?,?,?,?,?,?,?)",
        [
          req.params.id,
          plan || "Full Day",
          seatId ?? null,
          startDate || today(),
          endDate || today(),
          Number(fee || 0),
          "active",
          visit.from,
          visit.to,
        ],
      );
    }
    await conn.commit();
    res.json({ message: "Student updated." });
  } catch (e) {
    await conn.rollback();
    throw e;
  } finally {
    conn.release();
  }
}
export async function deactivateStudent(req, res) {
  await query("UPDATE students SET is_active=? WHERE id=?", [
    req.body.isActive ? 1 : 0,
    req.params.id,
  ]);
  res.json({ message: "Student status updated." });
}

export async function listSeats(req, res) {
  const date = req.query.date || today();
  const seats = await query(
    "SELECT * FROM seats ORDER BY lab_name, seat_number",
  );
  const bookings = await query(
    `SELECT b.id,b.seat_id,b.student_id,b.shift,b.status,b.start_date,b.end_date,s.name student_name
    FROM seat_bookings b JOIN students s ON s.id=b.student_id WHERE b.status='confirmed' AND b.start_date<=? AND b.end_date>=?`,
    [date, date],
  );
  res.json({ seats, bookings });
}
export async function createSeatBooking(req, res) {
  const { studentId, seatId, shift, startDate, endDate, amount } = req.body;
  const validDate = (value) =>
    /^\d{4}-\d{2}-\d{2}$/.test(String(value || "")) &&
    !Number.isNaN(new Date(`${value}T00:00:00Z`).getTime());
  if (
    !studentId ||
    !seatId ||
    !shiftSegments(shift).length ||
    !validDate(startDate) ||
    !validDate(endDate) ||
    endDate < startDate ||
    !Number.isFinite(Number(amount)) ||
    Number(amount) <= 0
  )
    throw fail(
      "Student, seat, shift, valid dates and a positive amount are required.",
    );
  const [students, seats] = await Promise.all([
    query("SELECT id FROM students WHERE id=? AND is_active=1", [studentId]),
    query("SELECT id FROM seats WHERE id=? AND is_active=1", [seatId]),
  ]);
  if (!students.length || !seats.length)
    throw fail("Student or seat is not available.", 404);
  // Use only validated shift values in the SQL expression. This avoids
  // comparing a database ENUM using one collation with a bound parameter
  // using another collation (utf8mb4_general_ci vs utf8mb4_unicode_ci).
  const requestedShiftSql = {
    Morning: "'Morning'",
    Afternoon: "'Afternoon'",
    "Full Day": "'Full Day'",
  }[shift];
  const shiftConflictCondition =
    shift === "Full Day"
      ? "shift IN ('Morning', 'Afternoon', 'Full Day')"
      : `(shift='Full Day' OR shift=${requestedShiftSql})`;
  const conflicts = await query(
    `SELECT id FROM seat_bookings
     WHERE seat_id=? AND status='confirmed'
       AND start_date<=? AND end_date>=?
       AND ${shiftConflictCondition}
     LIMIT 1`,
    [seatId, endDate, startDate],
  );
  if (conflicts.length)
    throw fail(
      "This seat is already booked for an overlapping shift during the selected dates.",
      409,
    );
  const [result] = await pool.execute(
    "INSERT INTO seat_bookings (student_id,seat_id,shift,start_date,end_date,amount,status) VALUES (?,?,?,?,?,?,?)",
    [
      studentId,
      seatId,
      shift,
      startDate,
      endDate,
      Number(amount),
      "pending_payment",
    ],
  );
  res.status(201).json({
    bookingId: result.insertId,
    status: "pending_payment",
    message:
      "Booking created. The seat is not locked until payment is verified.",
  });
}
export async function createLockerBooking(req, res) {
  const { studentId, lockerId, startDate, endDate, amount } = req.body;
  const validDate = (value) =>
    /^\d{4}-\d{2}-\d{2}$/.test(String(value || "")) &&
    !Number.isNaN(new Date(`${value}T00:00:00Z`).getTime());
  if (
    !studentId ||
    !lockerId ||
    !validDate(startDate) ||
    !validDate(endDate) ||
    endDate < startDate ||
    !Number.isFinite(Number(amount)) ||
    Number(amount) <= 0
  )
    throw fail(
      "Student, locker, valid dates and a positive amount are required.",
    );
  const [students, lockers] = await Promise.all([
    query("SELECT id FROM students WHERE id=? AND is_active=1", [studentId]),
    query("SELECT id FROM lockers WHERE id=? AND is_active=1", [lockerId]),
  ]);
  if (!students.length || !lockers.length)
    throw fail("Student or locker is not available.", 404);
  const conflicts = await query(
    "SELECT id FROM locker_bookings WHERE locker_id=? AND status='confirmed' AND start_date<=? AND end_date>=? LIMIT 1",
    [lockerId, endDate, startDate],
  );
  if (conflicts.length)
    throw fail("This locker is already booked during the selected dates.", 409);
  const [result] = await pool.execute(
    "INSERT INTO locker_bookings (student_id,locker_id,start_date,end_date,amount,status) VALUES (?,?,?,?,?,?)",
    [
      studentId,
      lockerId,
      startDate,
      endDate,
      Number(amount),
      "pending_payment",
    ],
  );
  res.status(201).json({
    bookingId: result.insertId,
    status: "pending_payment",
    message: "Locker is not locked until payment is verified.",
  });
}

async function reserveResourceSlots(conn, bookingType, booking) {
  const resourceType = bookingType;
  const resourceId =
    bookingType === "seat" ? booking.seat_id : booking.locker_id;
  const segments =
    bookingType === "seat" ? shiftSegments(booking.shift) : ["all"];
  const start = new Date(
    `${String(booking.start_date).slice(0, 10)}T00:00:00Z`,
  );
  const end = new Date(`${String(booking.end_date).slice(0, 10)}T00:00:00Z`);
  for (
    const day = new Date(start);
    day <= end;
    day.setUTCDate(day.getUTCDate() + 1)
  ) {
    const date = day.toISOString().slice(0, 10);
    for (const segment of segments) {
      await conn.execute(
        "INSERT INTO booking_resource_slots (resource_type,resource_id,booking_id,slot_date,slot_segment) VALUES (?,?,?,?,?)",
        [resourceType, resourceId, booking.id, date, segment],
      );
    }
  }
}

async function recordPaymentSuccess({
  bookingType,
  bookingId,
  razorpayPaymentId,
  orderId,
  amount,
  conn,
}) {
  const table = bookingType === "seat" ? "seat_bookings" : "locker_bookings";
  const resourceCol = bookingType === "seat" ? "seat_id" : "locker_id";
  const [rows] = await conn.execute(
    `SELECT * FROM ${table} WHERE id=? FOR UPDATE`,
    [bookingId],
  );
  if (!rows.length) throw fail("Booking not found.", 404);
  const booking = rows[0];
  if (booking.status === "confirmed") return { status: "paid" };
  if (booking.status === "refund_required")
    return { status: "refund_required" };
  if (!["pending_payment", "payment_failed"].includes(booking.status))
    throw fail("This booking is no longer payable.", 409);
  const [dupes] = await conn.execute(
    "SELECT id FROM payments WHERE gateway_payment_id=? LIMIT 1",
    [razorpayPaymentId],
  );
  if (dupes.length) return;
  try {
    await reserveResourceSlots(conn, bookingType, booking);
  } catch (error) {
    if (error.code !== "ER_DUP_ENTRY") throw error;
    await conn.execute(
      `UPDATE ${table} SET status='refund_required' WHERE id=?`,
      [bookingId],
    );
    await conn.execute(
      "INSERT INTO payments (student_id,booking_type,booking_id,amount,method,status,gateway_order_id,gateway_payment_id,note,paid_at) VALUES (?,?,?,?,?,?,?,?,?,NOW())",
      [
        booking.student_id,
        bookingType,
        bookingId,
        amount,
        "Razorpay",
        "refund_required",
        orderId,
        razorpayPaymentId,
        "Payment captured but resource was booked by another customer; refund required.",
      ],
    );
    return { status: "refund_required" };
  }
  await conn.execute(
    `UPDATE ${table} SET status='confirmed',confirmed_at=NOW() WHERE id=?`,
    [bookingId],
  );
  await conn.execute(
    "INSERT INTO payments (student_id,booking_type,booking_id,amount,method,status,gateway_order_id,gateway_payment_id,paid_at) VALUES (?,?,?,?,?,?,?,?,NOW())",
    [
      booking.student_id,
      bookingType,
      bookingId,
      amount,
      "Razorpay",
      "paid",
      orderId,
      razorpayPaymentId,
    ],
  );
  return { status: "paid" };
}

export async function createRazorpayOrder(req, res) {
  const { bookingType, bookingId } = req.body;
  if (!["seat", "locker"].includes(bookingType) || !bookingId)
    throw fail("Valid booking type and ID are required.");
  const table = bookingType === "seat" ? "seat_bookings" : "locker_bookings";
  const rows = await query(
    `SELECT id,student_id,amount,status FROM ${table} WHERE id=?`,
    [bookingId],
  );
  if (
    !rows.length ||
    !["pending_payment", "payment_failed"].includes(rows[0].status)
  )
    throw fail("Pending booking not found.", 404);
  const booking = rows[0];
  const order = await razorpayClient().orders.create({
    amount: Math.round(booking.amount * 100),
    currency: "INR",
    receipt: `UL-${bookingType}-${bookingId}`,
    notes: {
      bookingType,
      bookingId: String(bookingId),
      studentId: String(booking.student_id),
    },
  });
  await query(
    "UPDATE " +
      table +
      " SET status='pending_payment',gateway_order_id=? WHERE id=?",
    [order.id, bookingId],
  );
  res.json({
    keyId: process.env.RAZORPAY_KEY_ID,
    orderId: order.id,
    amount: order.amount,
    currency: order.currency,
  });
}
export async function verifyRazorpayPayment(req, res) {
  const {
    bookingType,
    bookingId,
    razorpay_order_id,
    razorpay_payment_id,
    razorpay_signature,
  } = req.body;
  if (!["seat", "locker"].includes(bookingType) || !bookingId)
    throw fail("Invalid booking details.");
  if (
    !verifyCheckoutSignature({
      orderId: razorpay_order_id,
      paymentId: razorpay_payment_id,
      signature: razorpay_signature,
    })
  )
    throw fail("Payment signature verification failed.", 400);
  const table = bookingType === "seat" ? "seat_bookings" : "locker_bookings";
  const rows = await query(
    `SELECT amount,gateway_order_id FROM ${table} WHERE id=?`,
    [bookingId],
  );
  if (!rows.length || rows[0].gateway_order_id !== razorpay_order_id)
    throw fail("Payment order does not match booking.", 400);
  const payment = await razorpayClient().payments.fetch(razorpay_payment_id);
  if (
    payment.order_id !== razorpay_order_id ||
    payment.status !== "captured" ||
    Number(payment.amount) !== Math.round(Number(rows[0].amount) * 100)
  )
    throw fail(
      "Razorpay has not confirmed the correct captured payment amount.",
      409,
    );
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const outcome = await recordPaymentSuccess({
      bookingType,
      bookingId,
      razorpayPaymentId: razorpay_payment_id,
      orderId: razorpay_order_id,
      amount: rows[0].amount,
      conn,
    });
    await conn.commit();
    res.json({
      status: outcome?.status || "paid",
      bookingStatus:
        outcome?.status === "refund_required" ? "refund_required" : "confirmed",
    });
  } catch (e) {
    await conn.rollback();
    throw e;
  } finally {
    conn.release();
  }
}
export async function razorpayWebhook(req, res) {
  if (!verifyWebhookSignature(req.rawBody, req.headers["x-razorpay-signature"]))
    return res.status(400).send("Invalid webhook signature");
  const event = req.body.event;
  if (event === "payment.captured") {
    const p = req.body.payload.payment.entity;
    const bookingType = p.notes?.bookingType;
    const bookingId = Number(p.notes?.bookingId);
    if (["seat", "locker"].includes(bookingType) && bookingId) {
      const table =
        bookingType === "seat" ? "seat_bookings" : "locker_bookings";
      const b = await query(
        `SELECT amount,gateway_order_id FROM ${table} WHERE id=?`,
        [bookingId],
      );
      if (b.length && b[0].gateway_order_id === p.order_id) {
        const conn = await pool.getConnection();
        try {
          await conn.beginTransaction();
          await recordPaymentSuccess({
            bookingType,
            bookingId,
            razorpayPaymentId: p.id,
            orderId: p.order_id,
            amount: b[0].amount,
            conn,
          });
          await conn.commit();
        } catch (e) {
          await conn.rollback();
          throw e;
        } finally {
          conn.release();
        }
      }
    }
  }
  if (event === "payment.failed") {
    const p = req.body.payload.payment.entity;
    await query(
      "UPDATE seat_bookings SET status='payment_failed' WHERE gateway_order_id=? AND status='pending_payment'",
      [p.order_id],
    );
    await query(
      "UPDATE locker_bookings SET status='payment_failed' WHERE gateway_order_id=? AND status='pending_payment'",
      [p.order_id],
    );
  }
  res.json({ received: true });
}
export async function recordManualPayment(req, res) {
  const {
    bookingType,
    bookingId,
    amount,
    method = "Cash",
    referenceNumber = "",
    note = "",
  } = req.body;
  const allowedMethods = ["Cash", "UPI", "Other"];
  if (
    !["seat", "locker"].includes(bookingType) ||
    !bookingId ||
    !Number.isFinite(Number(amount)) ||
    Number(amount) <= 0 ||
    !allowedMethods.includes(method)
  )
    throw fail(
      "Valid booking, amount and offline payment method are required.",
    );
  if (method !== "Cash" && !String(referenceNumber).trim())
    throw fail(
      "Enter the UPI transaction ID or bank transfer reference number.",
    );
  const table = bookingType === "seat" ? "seat_bookings" : "locker_bookings";
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const [rows] = await conn.execute(
      `SELECT * FROM ${table} WHERE id=? FOR UPDATE`,
      [bookingId],
    );
    if (
      !rows.length ||
      !["pending_payment", "payment_failed"].includes(rows[0].status)
    )
      throw fail("This booking is not awaiting payment.", 404);
    if (Number(amount) !== Number(rows[0].amount))
      throw fail("Payment amount must match the booking amount.");
    const [existing] = await conn.execute(
      "SELECT id FROM payments WHERE booking_type=? AND booking_id=? AND status='pending_verification' LIMIT 1",
      [bookingType, bookingId],
    );
    if (existing.length)
      throw fail(
        "A payment for this booking is already awaiting admin verification.",
        409,
      );
    const methodLabel = method === "Other" ? "Bank Transfer" : method;
    const details = [
      referenceNumber
        ? `${methodLabel} reference: ${String(referenceNumber).trim()}`
        : "",
      String(note || "").trim(),
    ]
      .filter(Boolean)
      .join(" | ")
      .slice(0, 500);
    await conn.execute(
      "INSERT INTO payments (student_id,booking_type,booking_id,amount,method,status,note) VALUES (?,?,?,?,?,?,?)",
      [
        rows[0].student_id,
        bookingType,
        bookingId,
        Number(amount),
        method,
        "pending_verification",
        details || null,
      ],
    );
    await conn.commit();
    res.status(201).json({
      status: "pending_verification",
      message: `${methodLabel} payment recorded and sent to Admin for verification. The booking is not confirmed yet.`,
    });
  } catch (e) {
    await conn.rollback();
    throw e;
  } finally {
    conn.release();
  }
}

// Kept for compatibility with older clients that still call /payments/cash.
export async function recordCashPayment(req, res) {
  req.body.method = req.body.method || "Cash";
  return recordManualPayment(req, res);
}

export async function verifyCashPayment(req, res) {
  const { paymentId, approve } = req.body;
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const [ps] = await conn.execute(
      "SELECT * FROM payments WHERE id=? AND method IN ('Cash','UPI','Other') AND status='pending_verification' FOR UPDATE",
      [paymentId],
    );
    if (!ps.length) throw fail("Pending offline payment not found.", 404);
    const payment = ps[0];
    if (!approve) {
      await conn.execute("UPDATE payments SET status='rejected' WHERE id=?", [
        paymentId,
      ]);
      await conn.commit();
      return res.json({
        status: "rejected",
        message: "Payment rejected. The booking remains unpaid.",
      });
    }

    // General staff-entered payments (membership, registration, other) do not
    // reserve a seat or locker, so Admin approval simply completes the record.
    if (
      !["seat", "locker"].includes(payment.booking_type) ||
      !payment.booking_id
    ) {
      await conn.execute(
        "UPDATE payments SET status='paid',paid_at=NOW(),verified_by=? WHERE id=?",
        [req.admin.id, paymentId],
      );
      await conn.commit();
      return res.json({
        status: "paid",
        message: "Payment verified and marked paid.",
      });
    }

    const table =
      payment.booking_type === "seat" ? "seat_bookings" : "locker_bookings";
    const [bookings] = await conn.execute(
      `SELECT * FROM ${table} WHERE id=? FOR UPDATE`,
      [payment.booking_id],
    );
    if (!bookings.length) throw fail("Booking not found.", 404);
    const booking = bookings[0];
    if (!["pending_payment", "payment_failed"].includes(booking.status))
      throw fail(
        "This booking is no longer awaiting payment verification.",
        409,
      );

    if (payment.booking_type === "seat") {
      const confirmedShift = booking.shift;
      const shiftConflictCondition =
        confirmedShift === "Full Day"
          ? "shift IN ('Morning', 'Afternoon', 'Full Day')"
          : confirmedShift === "Morning"
            ? "(shift='Full Day' OR shift='Morning')"
            : confirmedShift === "Afternoon"
              ? "(shift='Full Day' OR shift='Afternoon')"
              : null;
      if (!shiftConflictCondition) throw fail("Invalid seat shift.");
      const [conflicts] = await conn.execute(
        `SELECT id FROM seat_bookings
         WHERE seat_id=? AND id<>? AND status='confirmed'
           AND start_date<=? AND end_date>=? AND ${shiftConflictCondition}
         LIMIT 1`,
        [
          booking.seat_id,
          payment.booking_id,
          booking.end_date,
          booking.start_date,
        ],
      );
      if (conflicts.length)
        throw fail(
          "Seat is no longer available. Do not approve this payment; resolve the booking conflict first.",
        );
    } else {
      const [conflicts] = await conn.execute(
        "SELECT id FROM locker_bookings WHERE locker_id=? AND id<>? AND status='confirmed' AND start_date<=? AND end_date>=? LIMIT 1",
        [
          booking.locker_id,
          payment.booking_id,
          booking.end_date,
          booking.start_date,
        ],
      );
      if (conflicts.length)
        throw fail(
          "Locker is no longer available. Do not approve this payment; resolve the booking conflict first.",
        );
    }

    await reserveResourceSlots(conn, payment.booking_type, booking);
    await conn.execute(
      `UPDATE ${table} SET status='confirmed',confirmed_at=NOW() WHERE id=?`,
      [payment.booking_id],
    );
    await conn.execute(
      "UPDATE payments SET status='paid',paid_at=NOW(),verified_by=? WHERE id=?",
      [req.admin.id, paymentId],
    );
    await conn.commit();
    res.json({
      status: "paid",
      bookingStatus: "confirmed",
      message: "Payment verified and booking confirmed.",
    });
  } catch (e) {
    await conn.rollback();
    throw e;
  } finally {
    conn.release();
  }
}
export async function listPayments(req, res) {
  const where = [];
  const values = [];
  if (req.query.studentId) {
    where.push("p.student_id=?");
    values.push(req.query.studentId);
  }
  if (req.query.status) {
    where.push("p.status=?");
    values.push(req.query.status);
  }
  const rows = await query(
    `SELECT p.*, s.name student_name, s.phone,
      CASE WHEN p.booking_type='seat' THEN st.seat_number WHEN p.booking_type='locker' THEN lk.locker_number ELSE NULL END AS resource_number,
      sb.shift AS shift, COALESCE(sb.start_date, lb.start_date) AS booking_start_date,
      COALESCE(sb.end_date, lb.end_date) AS booking_end_date
     FROM payments p
     JOIN students s ON s.id=p.student_id
     LEFT JOIN seat_bookings sb ON p.booking_type='seat' AND sb.id=p.booking_id
     LEFT JOIN seats st ON st.id=sb.seat_id
     LEFT JOIN locker_bookings lb ON p.booking_type='locker' AND lb.id=p.booking_id
     LEFT JOIN lockers lk ON lk.id=lb.locker_id
     ${where.length ? "WHERE " + where.join(" AND ") : ""}
     ORDER BY p.created_at DESC`,
    values,
  );
  res.json(rows);
}
export async function listLockers(req, res) {
  res.json(
    await query(
      "SELECT l.*,s.name student_name FROM lockers l LEFT JOIN locker_bookings b ON b.locker_id=l.id AND b.status='confirmed' AND b.start_date<=CURDATE() AND b.end_date>=CURDATE() LEFT JOIN students s ON s.id=b.student_id ORDER BY l.locker_number",
    ),
  );
}
export async function createLocker(req, res) {
  const { lockerNumber, location = "" } = req.body;
  if (!lockerNumber) throw fail("Locker number required.");
  const r = await query(
    "INSERT INTO lockers (locker_number,location) VALUES (?,?)",
    [lockerNumber, location],
  );
  res.status(201).json({ id: r.insertId });
}
export async function listMemberships(req, res) {
  res.json(
    await query(
      `SELECT m.*,s.name student_name,s.phone FROM memberships m JOIN students s ON s.id=m.student_id ORDER BY m.id DESC`,
    ),
  );
}

export async function markAttendance(req, res) {
  const phone = safePhone(req.body.phone),
    password = String(req.body.password || ""),
    qrToken = String(req.body.qrToken || "");
  if (!/^\d{10}$/.test(phone) || !password || !qrToken)
    throw fail("Mobile number, password and the library QR code are required.");

  // 1) the QR must be the current library QR
  const settings = await query(
    "SELECT setting_value FROM app_settings WHERE setting_key='attendance_qr_token'",
  );
  const saved = settings.length ? settings[0].setting_value : "";
  if (
    !saved ||
    saved.length !== qrToken.length ||
    !crypto.timingSafeEqual(Buffer.from(saved), Buffer.from(qrToken))
  )
    throw fail(
      "This attendance QR code is invalid. Please scan the QR at the library.",
      403,
    );

  // 2) mobile number + portal password (same password the student uses for the student portal)
  const found = await query(
    `SELECT s.id,s.name,a.password_hash
     FROM students s LEFT JOIN student_accounts a ON a.student_id=s.id
     WHERE RIGHT(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(s.phone,' ',''),'+',''),'-',''),'(',''),')',''),10)=?
       AND s.is_active=1 LIMIT 2`,
    [phone],
  );
  if (!found.length) throw fail("Invalid mobile number or password.", 401);
  if (found.length > 1)
    throw fail(
      "More than one student has this mobile number. Please contact the library desk.",
      409,
    );
  const student = found[0];
  if (!student.password_hash)
    throw fail(
      "Your portal password is not set yet. Please ask the library desk to set it.",
      403,
    );
  if (!(await bcrypt.compare(password, student.password_hash)))
    throw fail("Invalid mobile number or password.", 401);

  // 3) membership must be running today
  const active = await query(
    "SELECT id FROM memberships WHERE student_id=? AND status='active' AND start_date<=CURDATE() AND end_date>=CURDATE() LIMIT 1",
    [student.id],
  );
  if (!active.length)
    throw fail(
      "Your membership is not active. Please contact the library desk.",
      403,
    );

  // 4) toggle check-in / check-out
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const [recent] = await conn.execute(
      "SELECT id FROM attendance WHERE student_id=? AND (check_in>=DATE_SUB(NOW(),INTERVAL 60 SECOND) OR check_out>=DATE_SUB(NOW(),INTERVAL 60 SECOND)) LIMIT 1",
      [student.id],
    );
    if (recent.length)
      throw fail(
        "You scanned a moment ago. Please wait a minute before scanning again.",
        429,
      );
    const [open] = await conn.execute(
      "SELECT id FROM attendance WHERE student_id=? AND attendance_date=CURDATE() AND check_out IS NULL ORDER BY id DESC LIMIT 1 FOR UPDATE",
      [student.id],
    );
    if (open.length) {
      await conn.execute("UPDATE attendance SET check_out=NOW() WHERE id=?", [
        open[0].id,
      ]);
      await conn.commit();
      return res.json({
        action: "check_out",
        student: student.name,
        message: "Check-out recorded.",
      });
    }
    await conn.execute(
      "INSERT INTO attendance (student_id,attendance_date,check_in) VALUES (?,CURDATE(),NOW())",
      [student.id],
    );
    await conn.commit();
    res.json({
      action: "check_in",
      student: student.name,
      message: "Check-in recorded.",
    });
  } catch (e) {
    await conn.rollback();
    throw e;
  } finally {
    conn.release();
  }
}
export async function attendanceHistory(req, res) {
  const rows = await query(
    `SELECT a.*,s.name student_name,s.phone FROM attendance a JOIN students s ON s.id=a.student_id WHERE (? IS NULL OR a.attendance_date=?) ORDER BY a.attendance_date DESC,a.check_in DESC`,
    [req.query.date || null, req.query.date || null],
  );
  res.json(rows);
}
export async function getAttendanceQr(req, res) {
  let [rows] = await query(
    "SELECT setting_value FROM app_settings WHERE setting_key='attendance_qr_token'",
  );
  if (!rows) {
    const token = crypto.randomBytes(32).toString("hex");
    await query(
      "INSERT INTO app_settings(setting_key,setting_value) VALUES('attendance_qr_token',?) ON DUPLICATE KEY UPDATE setting_value=setting_value",
      [token],
    );
    [rows] = await query(
      "SELECT setting_value FROM app_settings WHERE setting_key='attendance_qr_token'",
    );
  }
  const frontendUrl = (process.env.FRONTEND_URL || "http://localhost:5173")
    .split(",")[0]
    .trim()
    .replace(/\/$/, "");
  const url = `${frontendUrl}/attendance/scan?token=${rows.setting_value}`;
  const dataUrl = await QRCode.toDataURL(url, { width: 420, margin: 2 });
  res.json({ url, dataUrl });
}
export async function listPendingBookings(req, res) {
  const [seatRows, lockerRows] = await Promise.all([
    query(`
      SELECT b.id AS booking_id, 'seat' AS booking_type, b.status, b.amount,
        b.created_at, b.start_date, b.end_date, b.shift AS plan,
        s.id AS student_id, s.name AS student_name, s.phone,
        st.seat_number AS resource_number, st.lab_name AS resource_location
      FROM seat_bookings b
      JOIN students s ON s.id=b.student_id
      JOIN seats st ON st.id=b.seat_id
      WHERE b.status IN ('pending_payment','payment_failed','refund_required')
        AND NOT EXISTS (SELECT 1 FROM payments p WHERE p.booking_type='seat' AND p.booking_id=b.id AND p.status='pending_verification')
      ORDER BY b.created_at DESC
    `),
    query(`
      SELECT b.id AS booking_id, 'locker' AS booking_type, b.status, b.amount,
        b.created_at, b.start_date, b.end_date, NULL AS plan,
        s.id AS student_id, s.name AS student_name, s.phone,
        l.locker_number AS resource_number, l.location AS resource_location
      FROM locker_bookings b
      JOIN students s ON s.id=b.student_id
      JOIN lockers l ON l.id=b.locker_id
      WHERE b.status IN ('pending_payment','payment_failed','refund_required')
        AND NOT EXISTS (SELECT 1 FROM payments p WHERE p.booking_type='locker' AND p.booking_id=b.id AND p.status='pending_verification')
      ORDER BY b.created_at DESC
    `),
  ]);
  res.json(
    [...seatRows, ...lockerRows].sort(
      (a, b) =>
        new Date(b.created_at).getTime() - new Date(a.created_at).getTime(),
    ),
  );
}

export async function dashboard(req, res) {
  const [
    [students],
    [seatInventory],
    [seatOccupancy],
    [memberships],
    planBreakdown,
    [lockerInventory],
    [lockerOccupancy],
    [income],
    [todayAttendance],
    attendanceWeek,
    recentStudents,
    activity,
    [pendingBookings],
  ] = await Promise.all([
    query(`SELECT COUNT(*) total,
      COALESCE(SUM(is_active=1),0) active,
      COALESCE(SUM(YEAR(joined_on)=YEAR(CURDATE()) AND MONTH(joined_on)=MONTH(CURDATE())),0) newThisMonth
      FROM students`),
    query(
      `SELECT COUNT(*) total, COALESCE(SUM(is_active=1),0) active FROM seats`,
    ),
    query(`SELECT COUNT(DISTINCT seat_id) total FROM seat_bookings
      WHERE status='confirmed' AND start_date<=CURDATE() AND end_date>=CURDATE()`),
    query(`SELECT COUNT(*) total,
      COALESCE(SUM(status='active' AND start_date<=CURDATE() AND end_date>=CURDATE()),0) active
      FROM memberships`),
    query(`SELECT plan, COUNT(*) total FROM memberships
      WHERE status='active' AND start_date<=CURDATE() AND end_date>=CURDATE()
      GROUP BY plan`),
    query(
      `SELECT COUNT(*) total, COALESCE(SUM(is_active=1),0) active FROM lockers`,
    ),
    query(`SELECT COUNT(DISTINCT locker_id) total FROM locker_bookings
      WHERE status='confirmed' AND start_date<=CURDATE() AND end_date>=CURDATE()`),
    query(`SELECT COALESCE(SUM(amount),0) total FROM payments
      WHERE status='paid' AND MONTH(paid_at)=MONTH(CURDATE()) AND YEAR(paid_at)=YEAR(CURDATE())`),
    query(
      `SELECT COUNT(DISTINCT student_id) total FROM attendance WHERE attendance_date=CURDATE()`,
    ),
    query(`SELECT attendance_date AS day, COUNT(DISTINCT student_id) AS total
      FROM attendance WHERE attendance_date>=DATE_SUB(CURDATE(), INTERVAL 6 DAY)
      AND attendance_date<=CURDATE() GROUP BY attendance_date ORDER BY attendance_date`),
    query(`SELECT s.id,s.name,s.phone,s.joined_on,s.is_active,m.plan,m.end_date,
        st.seat_number,st.lab_name
      FROM students s
      LEFT JOIN memberships m ON m.id=(SELECT id FROM memberships WHERE student_id=s.id ORDER BY id DESC LIMIT 1)
      LEFT JOIN seats st ON st.id=m.seat_id
      ORDER BY s.id DESC LIMIT 6`),
    query(`SELECT * FROM (
        SELECT s.created_at AS activity_at, 'New student registered' AS title,
          CONCAT(s.name,' was added to the library') AS detail, 'student' AS activity_type
          FROM students s
        UNION ALL
        SELECT p.paid_at AS activity_at, 'Payment received' AS title,
          CONCAT('₹',FORMAT(p.amount,0),' received from ',s.name) AS detail, 'payment' AS activity_type
          FROM payments p JOIN students s ON s.id=p.student_id
          WHERE p.status='paid' AND p.paid_at IS NOT NULL
        UNION ALL
        SELECT a.check_in AS activity_at, 'Attendance check-in' AS title,
          CONCAT(s.name,' checked in') AS detail, 'attendance' AS activity_type
          FROM attendance a JOIN students s ON s.id=a.student_id
        UNION ALL
        SELECT b.confirmed_at AS activity_at, 'Seat booking confirmed' AS title,
          CONCAT(s.name,' · Seat ',st.seat_number) AS detail, 'seat' AS activity_type
          FROM seat_bookings b JOIN students s ON s.id=b.student_id
          JOIN seats st ON st.id=b.seat_id WHERE b.status='confirmed'
        UNION ALL
        SELECT b.confirmed_at AS activity_at, 'Locker assigned' AS title,
          CONCAT(s.name,' · Locker ',l.locker_number) AS detail, 'locker' AS activity_type
          FROM locker_bookings b JOIN students s ON s.id=b.student_id
          JOIN lockers l ON l.id=b.locker_id WHERE b.status='confirmed'
      ) events WHERE activity_at IS NOT NULL
      ORDER BY activity_at DESC LIMIT 8`),
    query(`SELECT
      (SELECT COUNT(*) FROM seat_bookings WHERE status IN ('pending_payment','payment_failed','refund_required')) +
      (SELECT COUNT(*) FROM locker_bookings WHERE status IN ('pending_payment','payment_failed','refund_required')) AS total`),
  ]);
  res.json({
    students: students || { total: 0, active: 0, newThisMonth: 0 },
    seats: {
      ...seatInventory,
      occupied: Number(seatOccupancy?.total || 0),
      available: Math.max(
        0,
        Number(seatInventory?.active || 0) - Number(seatOccupancy?.total || 0),
      ),
    },
    memberships: {
      ...memberships,
      byPlan: planBreakdown.reduce((acc, row) => {
        acc[row.plan] = Number(row.total || 0);
        return acc;
      }, {}),
    },
    lockers: {
      ...lockerInventory,
      occupied: Number(lockerOccupancy?.total || 0),
      available: Math.max(
        0,
        Number(lockerInventory?.active || 0) -
          Number(lockerOccupancy?.total || 0),
      ),
    },
    income,
    todayAttendance,
    attendanceWeek,
    recentStudents,
    activity,
    pendingBookings,
  });
}
