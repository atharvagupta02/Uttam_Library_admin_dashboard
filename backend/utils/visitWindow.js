// The exact time a student comes to the library (e.g. 08:00 to 11:00), filled in by staff at admission.
// It is informational: seat locking still follows the plan (Morning / Afternoon / Full Day).
const OPEN_MIN = 7 * 60; // library opens 7:00 AM
const CLOSE_MIN = 23 * 60; // latest 8-hour slot ends 11:00 PM
const HALF_DAY_MAX_MIN = 6 * 60; // Morning / Afternoon plans are 6-hour plans

const fail = (message) => Object.assign(new Error(message), { status: 400 });
const toMinutes = (v) => {
  const m = String(v ?? "")
    .trim()
    .match(/^(\d{1,2}):(\d{2})(?::\d{2})?$/);
  if (!m || +m[1] > 24 || +m[2] > 59) return null;
  return +m[1] * 60 + +m[2];
};
const hhmmss = (min) =>
  `${String(Math.floor(min / 60)).padStart(2, "0")}:${String(min % 60).padStart(2, "0")}:00`;

export function normalizeVisitWindow(plan, from, to) {
  const f = String(from ?? "").trim();
  const t = String(to ?? "").trim();
  if (!f && !t) return { from: null, to: null };
  if (!f || !t)
    throw fail(
      "Enter both the coming time and the leaving time, or leave both empty.",
    );
  const a = toMinutes(f);
  const b = toMinutes(t);
  if (a === null || b === null)
    throw fail("Enter valid times, for example 08:00 and 11:00.");
  if (b <= a) throw fail("The leaving time must be after the coming time.");
  const allDay = plan === "Full Day" && a === 0 && b === 24 * 60 - 1; // 24-hour plan
  if (!allDay && (a < OPEN_MIN || b > CLOSE_MIN))
    throw fail(
      "The library is open 7:00 AM to 11:00 PM. Choose times within these hours.",
    );
  if (plan !== "Full Day" && b - a > HALF_DAY_MAX_MIN)
    throw fail(
      "Morning and Afternoon plans cover up to 6 hours. Choose a shorter time or the Full Day plan.",
    );
  return { from: hhmmss(a), to: hhmmss(b) };
}

// On renewal/edit without new times, keep the student's previous coming time (if it still fits the plan).
export async function previousVisitWindow(conn, studentId, plan) {
  const [rows] = await conn.execute(
    "SELECT visit_from, visit_to FROM memberships WHERE student_id=? ORDER BY id DESC LIMIT 1",
    [studentId],
  );
  if (!rows.length || !rows[0].visit_from) return { from: null, to: null };
  try {
    return normalizeVisitWindow(plan, rows[0].visit_from, rows[0].visit_to);
  } catch {
    return { from: null, to: null };
  }
}
