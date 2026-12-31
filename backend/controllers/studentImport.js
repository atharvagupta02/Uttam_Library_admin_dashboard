import { pool, query } from "../config/db.js";
import { ensureMembershipSeatAvailable } from "./core.js";

const SYSTEM_PLANS = ["Morning", "Afternoon", "Full Day"];
// Today in India (UTC+5:30), whatever timezone the server runs in.
const todayIso = () =>
  new Date(Date.now() + 19800000).toISOString().slice(0, 10);
const fail = (message, status = 400, extra = {}) =>
  Object.assign(new Error(message), { status, ...extra });

/* ---------- CSV parsing (quotes, commas inside fields, CRLF, BOM) ---------- */
export function parseCsv(text) {
  const src = String(text || "").replace(/^\uFEFF/, "");
  const rows = [];
  let row = [];
  let cur = "";
  let inQuotes = false;
  const endRow = () => {
    row.push(cur);
    cur = "";
    if (row.some((v) => v.trim() !== "")) rows.push(row);
    row = [];
  };
  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    if (inQuotes) {
      if (c === '"') {
        if (src[i + 1] === '"') {
          cur += '"';
          i++;
        } else inQuotes = false;
      } else cur += c;
    } else if (c === '"') inQuotes = true;
    else if (c === ",") {
      row.push(cur);
      cur = "";
    } else if (c === "\n" || c === "\r") {
      if (c === "\r" && src[i + 1] === "\n") i++;
      endRow();
    } else cur += c;
  }
  if (cur !== "" || row.length) endRow();
  if (!rows.length) return { headers: [], records: [] };
  const key = (h) =>
    String(h)
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]/g, "");
  const headers = rows[0].map(key);
  const records = rows.slice(1).map((r, idx) => ({
    line: idx + 2,
    data: Object.fromEntries(headers.map((h, i) => [h, r[i] ?? ""])),
  }));
  return { headers, records };
}

/* ---------- value cleaning ---------- */
// The roster exports empty values as "'-" (apostrophe + dash). Treat those as empty.
const clean = (v) => {
  const s = String(v ?? "")
    .replace(/\s+/g, " ")
    .trim();
  if (!s || /^'?-+$/.test(s) || /^(n\/?a|null|none)$/i.test(s)) return null;
  return s;
};
const toIsoDate = (v) => {
  const s = clean(v);
  if (!s) return null;
  let y, m, d;
  let hit = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (hit) [, y, m, d] = hit;
  else if ((hit = s.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/)))
    [, d, m, y] = hit;
  else return null;
  const dt = new Date(Date.UTC(+y, +m - 1, +d));
  if (
    dt.getUTCFullYear() !== +y ||
    dt.getUTCMonth() !== +m - 1 ||
    dt.getUTCDate() !== +d
  )
    return null;
  return `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
};

/* ---------- analysis shared by preview and import ---------- */
async function analyse(csv, planMap = {}, conn = null) {
  const { headers, records } = parseCsv(csv);
  for (const need of ["name", "phone"]) {
    if (!headers.includes(need))
      throw fail(
        `The CSV must have a "${need === "name" ? "Name" : "Phone"}" column. Found: ${headers.join(", ") || "no header row"}.`,
      );
  }
  if (!records.length) throw fail("The CSV has a header but no student rows.");
  if (records.length > 5000)
    throw fail("Please import at most 5,000 students at a time.");

  const [existing, seatRows] = await Promise.all([
    query("SELECT phone FROM students"),
    query("SELECT id, seat_number, is_active FROM seats"),
  ]);
  const existingPhones = new Set(existing.map((r) => r.phone));
  const seatByNumber = new Map(seatRows.map((s) => [String(s.seat_number), s]));
  const seenPhones = new Set();
  const claimedSeats = new Map(); // seats already given to earlier rows of this same file
  const planClash = (a, b) => a === "Full Day" || b === "Full Day" || a === b;
  const csvPlans = new Map(); // csv plan label -> number of rows
  const out = [];
  const checker = conn || (await pool.getConnection());

  try {
    for (const { line, data } of records) {
      const r = {
        line,
        name: null,
        phone: null,
        action: "import",
        reasons: [],
        warnings: [],
      };
      out.push(r);
      r.name = clean(data.name);
      const digits = String(data.phone ?? "")
        .replace(/\D/g, "")
        .slice(-10);
      r.phone = /^[6-9]\d{9}$/.test(digits) ? digits : null;
      if (!r.name) {
        r.action = "skip";
        r.reasons.push("Name is missing");
      } else if (r.name.length > 150) {
        r.action = "skip";
        r.reasons.push("Name is longer than 150 characters");
      }
      if (!r.phone) {
        r.action = "skip";
        r.reasons.push("Phone is not a valid 10-digit Indian mobile number");
      } else if (existingPhones.has(r.phone)) {
        r.action = "skip";
        r.reasons.push("Already registered (same phone number)");
      } else if (seenPhones.has(r.phone)) {
        r.action = "skip";
        r.reasons.push("Repeated phone number inside the CSV");
      }
      if (r.phone) seenPhones.add(r.phone);
      if (r.action === "skip") {
        r.csvPlan = clean(data.currentplan);
        continue;
      }

      const statusText = clean(data.status);
      if (!statusText || /^active$/i.test(statusText)) r.isActive = true;
      else if (/^inactive$/i.test(statusText)) r.isActive = false;
      else {
        r.action = "skip";
        r.reasons.push(
          `Unknown status "${statusText}" (use Active or Inactive)`,
        );
        continue;
      }

      const joinedRaw = clean(data.joineddate);
      r.joined = joinedRaw ? toIsoDate(joinedRaw) : todayIso();
      if (!r.joined) {
        r.action = "skip";
        r.reasons.push(`Joined date "${joinedRaw}" is not a valid date`);
        continue;
      }

      const city = clean(data.city) || clean(data.address);
      r.address = city ? city.slice(0, 500) : "";

      // membership
      r.csvPlan = clean(data.currentplan);
      const hasPlan = r.csvPlan && !/^no active plan$/i.test(r.csvPlan);
      r.membership = null;
      if (hasPlan) {
        csvPlans.set(r.csvPlan, (csvPlans.get(r.csvPlan) || 0) + 1);
        const mapped = planMap[r.csvPlan];
        if (mapped === undefined || mapped === null || mapped === "__unset")
          r.needsMapping = true;
        else if (mapped !== "" && mapped !== "__none") {
          if (!SYSTEM_PLANS.includes(mapped)) {
            r.action = "skip";
            r.reasons.push(`Mapped plan "${mapped}" does not exist`);
            continue;
          }
          const end = toIsoDate(data.planexpiry);
          if (!end) {
            r.action = "skip";
            r.reasons.push("Plan expiry date is missing or invalid");
            continue;
          }
          if (end < r.joined) {
            r.action = "skip";
            r.reasons.push("Plan expiry is before the joined date");
            continue;
          }
          const seatNo = clean(data.assignedseat);
          let seatId = null;
          if (seatNo) {
            const seat = seatByNumber.get(seatNo);
            if (!seat)
              r.warnings.push(
                `Seat "${seatNo}" does not exist in the library (seats are 101–415); imported without a seat`,
              );
            else if (!seat.is_active)
              r.warnings.push(
                `Seat ${seatNo} is out of service; imported without a seat`,
              );
            else {
              try {
                const clashInFile = (claimedSeats.get(seat.id) || []).some(
                  (c) =>
                    planClash(c.plan, mapped) &&
                    c.start <= end &&
                    c.end >= r.joined,
                );
                if (clashInFile) throw new Error("clash");
                await ensureMembershipSeatAvailable(checker, {
                  seatId: seat.id,
                  plan: mapped,
                  startDate: r.joined,
                  endDate: end,
                });
                seatId = seat.id;
                claimedSeats.set(seat.id, [
                  ...(claimedSeats.get(seat.id) || []),
                  { plan: mapped, start: r.joined, end },
                ]);
              } catch (e) {
                r.warnings.push(
                  `Seat ${seatNo} is not free for this period; imported without a seat`,
                );
              }
            }
          }
          r.membership = {
            plan: mapped,
            seatId,
            start: r.joined,
            end,
            status: !r.isActive
              ? "cancelled"
              : end < todayIso()
                ? "expired"
                : "active",
          };
        }
      } else if (clean(data.assignedseat)) {
        r.warnings.push(
          `Seat "${clean(data.assignedseat)}" ignored because the student has no active plan`,
        );
      }
      r.hasGuardian = !!(clean(data.guardianname) || clean(data.guardianphone));
    }
  } finally {
    if (!conn) checker.release();
  }
  return {
    out,
    csvPlans: [...csvPlans].map(([label, rows]) => ({ label, rows })),
  };
}

function summarise({ out, csvPlans }, planMap) {
  const importable = out.filter(
    (r) => r.action === "import" && !r.needsMapping,
  );
  const blocked = out.filter((r) => r.action === "import" && r.needsMapping);
  const skipped = out.filter((r) => r.action === "skip");
  return {
    totalRows: out.length,
    willImport: importable.length,
    activeStudents: importable.filter((r) => r.isActive).length,
    inactiveStudents: importable.filter((r) => !r.isActive).length,
    withMembership: importable.filter((r) => r.membership).length,
    withoutMembership: importable.filter((r) => !r.membership).length,
    waitingForPlanMapping: blocked.length,
    skippedCount: skipped.length,
    skipped: skipped
      .slice(0, 300)
      .map((r) => ({
        line: r.line,
        name: r.name,
        phone: r.phone,
        reason: r.reasons.join("; "),
      })),
    warnings: out
      .filter((r) => r.warnings.length && r.action === "import")
      .slice(0, 100)
      .map((r) => ({
        line: r.line,
        name: r.name,
        message: r.warnings.join("; "),
      })),
    guardianDetailsNotImported: importable.filter((r) => r.hasGuardian).length,
    plans: csvPlans.map((p) => ({ ...p, mappedTo: planMap[p.label] ?? null })),
    systemPlans: SYSTEM_PLANS,
  };
}

export async function previewStudentImport(req, res) {
  const planMap = req.body.planMap || {};
  res.json(summarise(await analyse(req.body.csv, planMap), planMap));
}

export async function importStudents(req, res) {
  const planMap = req.body.planMap || {};
  const conn = await pool.getConnection();
  try {
    // re-checked on the server: the preview a browser saw is never trusted
    const analysis = await analyse(req.body.csv, planMap, conn);
    const summary = summarise(analysis, planMap);
    if (summary.waitingForPlanMapping)
      throw fail(
        "Choose which library plan each CSV plan should become before importing.",
        422,
        { summary },
      );
    const rows = analysis.out.filter((r) => r.action === "import");
    await conn.beginTransaction(); // all-or-nothing
    for (const r of rows) {
      const [ins] = await conn.execute(
        "INSERT INTO students (name, phone, address, joined_on, is_active) VALUES (?,?,?,?,?)",
        [r.name, r.phone, r.address, r.joined, r.isActive ? 1 : 0],
      );
      if (r.membership) {
        const m = r.membership;
        await conn.execute(
          "INSERT INTO memberships (student_id, plan, seat_id, start_date, end_date, fee, status) VALUES (?,?,?,?,?,?,?)",
          [ins.insertId, m.plan, m.seatId, m.start, m.end, 0, m.status],
        );
      }
    }
    await conn.commit();
    res
      .status(201)
      .json({
        ...summary,
        imported: rows.length,
        message: `${rows.length} students imported.`,
      });
  } catch (e) {
    await conn.rollback().catch(() => {});
    if (e.code === "ER_DUP_ENTRY")
      throw fail(
        "A phone number in the file was registered by someone else while importing. Nothing was imported; please try again.",
        409,
      );
    throw e;
  } finally {
    conn.release();
  }
}
