import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { pool, query } from "../config/db.js";
import {
  normalizeVisitWindow,
  previousVisitWindow,
} from "../utils/visitWindow.js";
import { ensureMembershipSeatAvailable } from "./core.js";

const fail = (message, status = 400) =>
  Object.assign(new Error(message), { status });
const tokenFor = (payload) =>
  jwt.sign(payload, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || "12h",
  });
const cleanPhone = (v) =>
  String(v || "")
    .replace(/\D/g, "")
    .slice(-10);
// Today in India (UTC+5:30), whatever timezone the server runs in.
const today = () => new Date(Date.now() + 19800000).toISOString().slice(0, 10);

export async function staffLogin(req, res) {
  const username = String(req.body.username || "").trim(),
    password = String(req.body.password || "");
  const rows = await query(
    "SELECT id,name,username,password_hash FROM staff WHERE username=? AND is_active=1 LIMIT 1",
    [username],
  );
  if (!rows.length || !(await bcrypt.compare(password, rows[0].password_hash)))
    throw fail("Invalid staff username or password.", 401);
  const u = rows[0];
  const token = tokenFor({
    id: u.id,
    name: u.name,
    username: u.username,
    role: "staff",
  });
  res.json({
    token,
    user: { id: u.id, name: u.name, username: u.username, role: "staff" },
  });
}
export async function studentLogin(req, res) {
  const phone = cleanPhone(req.body.phone),
    password = String(req.body.password || "");
  if (!/^\d{10}$/.test(phone) || !password)
    throw fail("Enter your registered mobile number and password.");

  // Match the last 10 digits so older records saved with +91, spaces or
  // punctuation still match the normalized mobile number entered at login.
  const rows = await query(
    `
    SELECT s.id,s.name,s.phone,s.is_active,a.password_hash
    FROM students s
    LEFT JOIN student_accounts a ON a.student_id=s.id
    WHERE RIGHT(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(s.phone,' ',''),'+',''),'-',''),'(',''),')',''),10)=?
      AND s.is_active=1
    LIMIT 2
  `,
    [phone],
  );
  if (!rows.length) throw fail("Invalid mobile number or password.", 401);
  if (rows.length > 1)
    throw fail(
      "More than one student record matches this mobile number. Please ask the library administrator to correct the student records.",
      409,
    );
  if (!rows[0].password_hash)
    throw fail(
      "Student portal access is not enabled yet. Ask staff to set the portal password in the Student Directory.",
      403,
    );
  if (!(await bcrypt.compare(password, rows[0].password_hash)))
    throw fail(
      "Invalid mobile number or password. Ask staff to reset the portal password if it still does not work.",
      401,
    );

  const s = rows[0];
  const token = tokenFor({
    id: s.id,
    name: s.name,
    phone: s.phone,
    role: "student",
  });
  res.json({
    token,
    user: { id: s.id, name: s.name, phone: s.phone, role: "student" },
  });
}
export async function createStaff(req, res) {
  const { name, username, password } = req.body;
  if (
    !String(name || "").trim() ||
    !String(username || "").trim() ||
    String(password || "").length < 8
  )
    throw fail(
      "Name, username and a password of at least 8 characters are required.",
    );
  const hash = await bcrypt.hash(password, 12);
  try {
    const [r] = await pool.execute(
      "INSERT INTO staff(name,username,password_hash) VALUES(?,?,?)",
      [name.trim(), username.trim(), hash],
    );
    res.status(201).json({
      id: r.insertId,
      name: name.trim(),
      username: username.trim(),
      is_active: 1,
    });
  } catch (e) {
    if (e.code === "ER_DUP_ENTRY")
      throw fail("That staff username is already in use.", 409);
    throw e;
  }
}
export async function listStaff(req, res) {
  res.json(
    await query("SELECT id,name,username,is_active FROM staff ORDER BY name"),
  );
}
export async function updateStaff(req, res) {
  const { name, isActive, password } = req.body;
  if (password && String(password).length < 8)
    throw fail("Password must contain at least 8 characters.");
  const sets = [],
    vals = [];
  if (name !== undefined) {
    sets.push("name=?");
    vals.push(String(name).trim());
  }
  if (isActive !== undefined) {
    sets.push("is_active=?");
    vals.push(isActive ? 1 : 0);
  }
  if (password) {
    sets.push("password_hash=?");
    vals.push(await bcrypt.hash(password, 12));
  }
  if (!sets.length) throw fail("No changes supplied.");
  vals.push(req.params.id);
  await query(`UPDATE staff SET ${sets.join(",")} WHERE id=?`, vals);
  res.json({ message: "Staff account updated." });
}
export async function setStudentAccess(req, res) {
  const studentId = Number(req.params.id),
    password = String(req.body.password || "");
  if (!studentId || password.length < 8)
    throw fail("A password of at least 8 characters is required.");
  const exists = await query("SELECT id FROM students WHERE id=?", [studentId]);
  if (!exists.length) throw fail("Student not found.", 404);
  const hash = await bcrypt.hash(password, 12);
  await query(
    "INSERT INTO student_accounts(student_id,password_hash) VALUES(?,?) ON DUPLICATE KEY UPDATE password_hash=VALUES(password_hash)",
    [studentId, hash],
  );
  res.json({ message: "Student portal access is ready." });
}
export async function staffDashboard(req, res) {
  const [[students], [todayAttendance], [pending], [income]] =
    await Promise.all([
      query("SELECT COUNT(*) total,SUM(is_active=1) active FROM students"),
      query(
        "SELECT COUNT(*) total FROM attendance WHERE attendance_date=CURDATE()",
      ),
      query(
        "SELECT COUNT(*) total FROM payments WHERE status='pending_verification'",
      ),
      query(
        "SELECT COALESCE(SUM(amount),0) total FROM payments WHERE status='paid' AND DATE(paid_at)=CURDATE()",
      ),
    ]);
  res.json({
    students,
    todayAttendance,
    pendingPayments: pending,
    incomeToday: income,
  });
}
export async function studentDashboard(req, res) {
  const id = req.user.id;
  const [[student], memberships, payments, attendance, lockers] =
    await Promise.all([
      query(
        "SELECT id,name,phone,address,joined_on FROM students WHERE id=? AND is_active=1",
        [id],
      ),
      query(
        "SELECT m.id,m.plan,m.start_date,m.end_date,m.visit_from,m.visit_to,m.fee,m.status,s.seat_number,s.lab_name FROM memberships m LEFT JOIN seats s ON s.id=m.seat_id WHERE m.student_id=? ORDER BY m.id DESC",
        [id],
      ),
      query(
        "SELECT id,booking_type,amount,method,status,paid_at,created_at,note FROM payments WHERE student_id=? ORDER BY id DESC LIMIT 30",
        [id],
      ),
      query(
        "SELECT attendance_date,check_in,check_out FROM attendance WHERE student_id=? ORDER BY attendance_date DESC, id DESC LIMIT 30",
        [id],
      ),
      query(
        "SELECT l.locker_number,l.location,b.start_date,b.end_date FROM locker_bookings b JOIN lockers l ON l.id=b.locker_id WHERE b.student_id=? AND b.status='confirmed' AND b.end_date>=CURDATE() ORDER BY b.id DESC LIMIT 1",
        [id],
      ),
    ]);
  if (!student) throw fail("Student record is unavailable.", 404);
  res.json({
    student,
    memberships,
    payments,
    attendance,
    locker: lockers[0] || null,
  });
}
export async function manualAttendance(req, res) {
  const { studentId, action = "check_in", date = today() } = req.body;
  if (!studentId || !["check_in", "check_out"].includes(action))
    throw fail("Student and a valid attendance action are required.");
  const rows = await query(
    "SELECT id,name FROM students WHERE id=? AND is_active=1",
    [studentId],
  );
  if (!rows.length) throw fail("Active student not found.", 404);
  if (action === "check_in") {
    const open = await query(
      "SELECT id FROM attendance WHERE student_id=? AND attendance_date=? AND check_out IS NULL LIMIT 1",
      [studentId, date],
    );
    if (open.length) throw fail("This student is already checked in.", 409);
    await query(
      "INSERT INTO attendance(student_id,attendance_date,check_in) VALUES(?,?,NOW())",
      [studentId, date],
    );
  } else {
    const open = await query(
      "SELECT id FROM attendance WHERE student_id=? AND attendance_date=? AND check_out IS NULL ORDER BY id DESC LIMIT 1",
      [studentId, date],
    );
    if (!open.length)
      throw fail("No open check-in found for this student.", 409);
    await query("UPDATE attendance SET check_out=NOW() WHERE id=?", [
      open[0].id,
    ]);
  }
  res.json({
    message:
      action === "check_in" ? "Check-in recorded." : "Check-out recorded.",
    student: rows[0].name,
  });
}
export async function renewMembership(req, res) {
  const {
    studentId,
    plan,
    seatId = null,
    startDate = today(),
    endDate,
    fee,
  } = req.body;
  if (
    !studentId ||
    !["Morning", "Afternoon", "Full Day"].includes(plan) ||
    !endDate ||
    endDate < startDate ||
    Number(fee) < 0
  )
    throw fail("Student, valid plan, dates and fee are required.");
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const [unpaid] = await conn.execute(
      "SELECT id FROM memberships WHERE student_id=? AND status='pending' LIMIT 1",
      [studentId],
    );
    if (unpaid.length)
      throw fail(
        "This student already has an unpaid membership. Collect that payment or edit the student.",
        409,
      );
    await ensureMembershipSeatAvailable(conn, {
      seatId,
      plan,
      startDate,
      endDate,
      studentId,
    });
    const visit =
      req.body.visitFrom !== undefined || req.body.visitTo !== undefined
        ? normalizeVisitWindow(plan, req.body.visitFrom, req.body.visitTo)
        : await previousVisitWindow(conn, studentId, plan);
    const [r] = await conn.execute(
      "INSERT INTO memberships(student_id,plan,seat_id,start_date,end_date,fee,status,visit_from,visit_to) VALUES(?,?,?,?,?,?,?,?,?)",
      [
        studentId,
        plan,
        seatId || null,
        startDate,
        endDate,
        Number(fee),
        Number(fee) > 0 ? "pending" : "active",
        visit.from,
        visit.to,
      ],
    );
    await conn.commit();
    res.status(201).json({ id: r.insertId, message: "Membership renewed." });
  } catch (e) {
    await conn.rollback();
    throw e;
  } finally {
    conn.release();
  }
}
export async function recordPayment(req, res) {
  const {
    studentId,
    bookingType = "membership",
    amount,
    method = "Cash",
    note = "",
  } = req.body;
  if (
    !studentId ||
    !["membership", "registration", "other"].includes(bookingType) ||
    !["Cash", "UPI", "Other"].includes(method) ||
    !Number.isFinite(Number(amount)) ||
    Number(amount) <= 0
  )
    throw fail(
      "Choose a student, a valid payment type, an offline method and a positive amount.",
    );
  if (method !== "Cash" && !String(note || "").trim())
    throw fail(
      "Enter the UPI transaction ID or bank transfer reference number.",
    );
  const student = await query(
    "SELECT id FROM students WHERE id=? AND is_active=1",
    [studentId],
  );
  if (!student.length) throw fail("Active student not found.", 404);
  const noteText = [
    note
      ? method === "Other"
        ? `Bank Transfer reference: ${String(note).trim()}`
        : method === "UPI"
          ? `UPI reference: ${String(note).trim()}`
          : String(note).trim()
      : "",
  ]
    .filter(Boolean)
    .join(" | ")
    .slice(0, 500);
  // Link a full membership payment to the unpaid membership, so approval activates it.
  let membershipId = null;
  if (bookingType === "membership") {
    const [unpaid] = await query(
      `SELECT m.id,m.fee FROM memberships m WHERE m.student_id=? AND m.status='pending'
         AND NOT EXISTS (SELECT 1 FROM payments p WHERE p.booking_type='membership' AND p.booking_id=m.id AND p.status='pending_verification')
       ORDER BY m.id LIMIT 1`,
      [studentId],
    );
    if (unpaid && Number(amount) < Number(unpaid.fee))
      throw fail(
        `The unpaid membership fee is ₹${unpaid.fee}. Enter the full amount.`,
      );
    membershipId = unpaid?.id ?? null;
  }
  const [r] = await pool.execute(
    "INSERT INTO payments(student_id,booking_type,booking_id,amount,method,status,note) VALUES(?,?,?,?,?, 'pending_verification',?)",
    [
      studentId,
      bookingType,
      membershipId,
      Number(amount),
      method,
      noteText || null,
    ],
  );
  res.status(201).json({
    id: r.insertId,
    status: "pending_verification",
    message:
      "Payment entry saved and sent to Admin for verification. It will appear as Paid after Admin approval.",
  });
}
export async function studentReceipt(req, res) {
  const rows = await query(
    "SELECT p.*,s.name student_name,s.phone FROM payments p JOIN students s ON s.id=p.student_id WHERE p.id=? AND p.student_id=? AND p.status='paid'",
    [req.params.id, req.user.id],
  );
  if (!rows.length) throw fail("Receipt not found.", 404);
  res.json({
    ...rows[0],
    receiptNumber: `UL-${String(rows[0].id).padStart(6, "0")}`,
  });
}

export async function cancelUnpaidMembership(req, res) {
  const [result] = await pool.execute(
    `UPDATE memberships SET status='cancelled' WHERE id=? AND status='pending'
       AND NOT EXISTS (SELECT 1 FROM payments p WHERE p.booking_type='membership' AND p.booking_id=memberships.id AND p.status='pending_verification')`,
    [req.params.id],
  );
  if (!result.affectedRows)
    throw fail(
      "Only an unpaid membership can be changed. If a payment is waiting for approval, reject it first.",
      409,
    );
  res.json({ message: "Unpaid membership removed." });
}

export async function listMembershipPlans(req, res) {
  const rows = await query(
    "SELECT plan, fee, months FROM membership_plans ORDER BY FIELD(plan,'Morning','Afternoon','Full Day'), plan",
  );
  res.json(rows);
}

export async function saveMembershipPlan(req, res) {
  const plan = String(req.body.plan || "").trim();
  const fee = Number(req.body.fee);
  const months = Number(req.body.months);
  if (
    !["Morning", "Afternoon", "Full Day"].includes(plan) ||
    !Number.isFinite(fee) ||
    fee < 0 ||
    !Number.isInteger(months) ||
    months < 1
  ) {
    throw fail(
      "Enter a plan name, a valid fee and a duration of at least one month.",
    );
  }
  await query(
    "INSERT INTO membership_plans(plan,fee,months) VALUES(?,?,?) ON DUPLICATE KEY UPDATE fee=VALUES(fee), months=VALUES(months)",
    [plan, fee, months],
  );
  res.status(201).json({ message: "Membership plan saved." });
}

export async function listNotifications(req, res) {
  const role = req.user.role;
  const userType = role === "admin" ? "admin" : role;
  const rows = await query(
    `SELECT n.id,n.title,n.message,n.audience,n.created_at,
      IF(r.notification_id IS NULL,0,1) AS is_read
     FROM notifications n
     LEFT JOIN notification_reads r
       ON r.notification_id=n.id AND r.user_type=? AND r.user_id=?
     WHERE ?='admin' OR n.audience='all' OR n.audience=?
     ORDER BY n.created_at DESC LIMIT 50`,
    [
      userType,
      req.user.id,
      role,
      role === "admin" ? "admin" : role === "staff" ? "staff" : "students",
    ],
  );
  res.json(rows);
}

export async function createNotification(req, res) {
  const title = String(req.body.title || "").trim();
  const message = String(req.body.message || "").trim();
  const audience = String(req.body.audience || "all");
  if (!title || !message) throw fail("A title and message are required.");
  if (!["all", "staff", "students", "admin"].includes(audience)) {
    throw fail("Choose a valid notification audience.");
  }
  const [result] = await pool.execute(
    "INSERT INTO notifications(title,message,audience,created_by) VALUES(?,?,?,?)",
    [title.slice(0, 140), message.slice(0, 2000), audience, req.user.id],
  );
  res.status(201).json({ id: result.insertId, message: "Notification sent." });
}

export async function markNotificationRead(req, res) {
  await query(
    `INSERT INTO notification_reads(notification_id,user_type,user_id)
     SELECT id,?,? FROM notifications WHERE id=?
     ON DUPLICATE KEY UPDATE read_at=CURRENT_TIMESTAMP`,
    [req.user.role, req.user.id, req.params.id],
  );
  res.json({ message: "Notification marked as read." });
}
