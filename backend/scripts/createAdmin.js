import "dotenv/config";
import bcrypt from "bcryptjs";
import { pool } from "../config/db.js";
const [, , username, name, ...passwordParts] = process.argv;
const password = passwordParts.join(" ");
if (!username || !name || password.length < 10) {
  console.error(
    "Usage: npm run create-admin -- <username> <name> <password-at-least-10-chars>",
  );
  process.exit(1);
}
try {
  const hash = await bcrypt.hash(password, 12);
  await pool.execute(
    "INSERT INTO admins(username,name,password_hash) VALUES(?,?,?) ON DUPLICATE KEY UPDATE name=VALUES(name),password_hash=VALUES(password_hash),is_active=1",
    [username, name, hash],
  );
  console.log("Admin account created/updated.");
} catch (e) {
  console.error(e.message);
  process.exitCode = 1;
} finally {
  await pool.end();
}
