import { query } from "../config/db.js";

const fail = (message, status = 400) => Object.assign(new Error(message), { status });
// Only small JPEG images made by the app are accepted.
const isJpeg = (v, max) =>
  typeof v === "string" && v.length <= max && /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(v);

export async function getStudentPhoto(req, res) {
  const [row] = await query("SELECT photo FROM student_photos WHERE student_id=?", [req.params.id]);
  res.json({ photo: row?.photo || null });
}

export async function saveStudentPhoto(req, res) {
  const { photo, thumb } = req.body;
  if (photo === null) {
    await query("DELETE FROM student_photos WHERE student_id=?", [req.params.id]);
  } else {
    if (!isJpeg(photo, 300000) || !isJpeg(thumb, 20000)) throw fail("Choose a valid photo.");
    await query(
      "INSERT INTO student_photos (student_id,photo,thumb) VALUES (?,?,?) ON DUPLICATE KEY UPDATE photo=VALUES(photo), thumb=VALUES(thumb)",
      [req.params.id, photo, thumb],
    );
  }
  res.json({ message: "Photo saved." });
}
