import { query } from "../config/db.js";

const fail = (message, status = 400) =>
  Object.assign(new Error(message), { status });
// Today in India (UTC+5:30), whatever timezone the server runs in.
const today = () => new Date(Date.now() + 19800000).toISOString().slice(0, 10);
const INCOME = [
  "Membership",
  "Registration fee",
  "Locker charge",
  "Other income",
];
const EXPENSE = [
  "Staff salary",
  "Rent",
  "Electricity",
  "Internet",
  "Maintenance",
  "Stationery",
  "Other expense",
];
const validDate = (v) =>
  /^\d{4}-\d{2}-\d{2}$/.test(String(v || "")) &&
  !Number.isNaN(new Date(`${v}T00:00:00Z`).getTime());

const categoryOf = (bookingType) =>
  ({
    seat: "Membership",
    membership: "Membership",
    registration: "Registration fee",
    locker: "Locker charge",
  })[bookingType] || "Other income";

/** Everything the Reports page needs: paid student payments (read-only) + manual entries + reconciliations. */
export async function getLedger(req, res) {
  const [paid, manual, recons] = await Promise.all([
    query(`SELECT p.id, DATE(COALESCE(p.paid_at,p.created_at)) AS date, p.amount, p.method, p.booking_type, p.note, s.name AS student_name
           FROM payments p JOIN students s ON s.id=p.student_id
           WHERE p.status='paid' AND COALESCE(p.paid_at,p.created_at) >= DATE_SUB(CURDATE(), INTERVAL 13 MONTH)`),
    query(`SELECT id, entry_date AS date, entry_type AS type, category, amount, mode, note
           FROM ledger_entries WHERE entry_date >= DATE_SUB(CURDATE(), INTERVAL 13 MONTH)`),
    query(`SELECT recon_date AS date, counted_cash AS cash, credited_upi AS upi, note
           FROM cash_reconciliations WHERE recon_date >= DATE_SUB(CURDATE(), INTERVAL 13 MONTH)`),
  ]);
  const entries = [
    // negative ids = automatic entries from the payments table (cannot be edited here)
    ...paid.map((p) => ({
      id: -p.id,
      auto: true,
      date: String(p.date).slice(0, 10),
      type: "Income",
      category: categoryOf(p.booking_type),
      amount: Number(p.amount),
      mode: p.method === "Cash" ? "Cash" : "UPI", // Razorpay / UPI / other digital = UPI bucket
      note: `${p.student_name}${p.note ? " – " + p.note : ""} (payment)`,
    })),
    ...manual.map((m) => ({
      ...m,
      date: String(m.date).slice(0, 10),
      amount: Number(m.amount),
      note: m.note || "",
    })),
  ];
  res.json({
    entries,
    recons: Object.fromEntries(
      recons.map((r) => [
        String(r.date).slice(0, 10),
        { cash: Number(r.cash), upi: Number(r.upi), note: r.note || "" },
      ]),
    ),
  });
}

function readEntry(body) {
  const type = body.type,
    category = String(body.category || ""),
    mode = body.mode || "Cash";
  const amount = Number(body.amount),
    date = body.date,
    note = String(body.note || "")
      .trim()
      .slice(0, 500);
  if (!["Income", "Expense"].includes(type))
    throw fail("Choose Income or Expense.");
  if (!(type === "Income" ? INCOME : EXPENSE).includes(category))
    throw fail("Choose a valid category.");
  if (!["Cash", "UPI"].includes(mode))
    throw fail("Payment mode must be Cash or UPI.");
  if (!(amount > 0) || amount > 10000000)
    throw fail("Enter an amount greater than 0.");
  if (!validDate(date) || date > today())
    throw fail("Choose today or an earlier date.");
  return [date, type, category, amount, mode, note];
}

export async function createEntry(req, res) {
  const v = readEntry(req.body);
  const r = await query(
    "INSERT INTO ledger_entries (entry_date,entry_type,category,amount,mode,note,created_by) VALUES (?,?,?,?,?,?,?)",
    [...v, req.admin.id],
  );
  res.status(201).json({ id: r.insertId });
}
export async function updateEntry(req, res) {
  const r = await query(
    "UPDATE ledger_entries SET entry_date=?,entry_type=?,category=?,amount=?,mode=?,note=? WHERE id=?",
    [...readEntry(req.body), Number(req.params.id)],
  );
  if (!r.affectedRows) throw fail("Entry not found.", 404);
  res.json({ message: "Entry updated." });
}
export async function deleteEntry(req, res) {
  const r = await query("DELETE FROM ledger_entries WHERE id=?", [
    Number(req.params.id),
  ]);
  if (!r.affectedRows) throw fail("Entry not found.", 404);
  res.json({ message: "Entry deleted." });
}
export async function saveReconciliation(req, res) {
  const { date, cash, upi } = req.body;
  const note = String(req.body.note || "")
    .trim()
    .slice(0, 500);
  if (!validDate(date) || date > today())
    throw fail("Choose today or an earlier date.");
  if (!(Number(cash) >= 0) || !(Number(upi) >= 0) || cash === "" || upi === "")
    throw fail("Enter both the counted cash and the UPI credited.");
  await query(
    `INSERT INTO cash_reconciliations (recon_date,counted_cash,credited_upi,note) VALUES (?,?,?,?)
     ON DUPLICATE KEY UPDATE counted_cash=VALUES(counted_cash),credited_upi=VALUES(credited_upi),note=VALUES(note)`,
    [date, Number(cash), Number(upi), note],
  );
  res.json({ message: "Reconciliation saved." });
}
