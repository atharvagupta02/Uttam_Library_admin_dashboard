import mysql from "mysql2/promise";
import dotenv from "dotenv";
dotenv.config();

const required = ["DB_HOST", "DB_NAME", "DB_USER", "DB_PASSWORD"];
const missing = required.filter((key) => !process.env[key]);
if (missing.length)
  throw new Error(
    `Missing database environment variables: ${missing.join(", ")}`,
  );

export const pool = mysql.createPool({
  host: process.env.DB_HOST,
  port: Number(process.env.DB_PORT || 3306),
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
  waitForConnections: true,
  connectionLimit: Number(process.env.DB_CONNECTION_LIMIT || 10),
  queueLimit: 0,
  // Serverless hosts keep instances paused, so don't hold idle connections for long.
  enableKeepAlive: true,
  maxIdle: 2,
  idleTimeout: 10000,
  timezone: "Z",
  dateStrings: true,
  decimalNumbers: true,
});

// Save and read all times in India time (the server itself may run in UTC).
pool.on("connection", (connection) => {
  connection.query("SET time_zone = '+05:30'", (error) => {
    if (error) console.error("Could not set database timezone:", error.message);
  });
});

// A pooled connection may already have been closed by the database server.
const DROPPED = [
  "ECONNRESET",
  "EPIPE",
  "ETIMEDOUT",
  "PROTOCOL_CONNECTION_LOST",
];

export async function query(sql, params = []) {
  // Only reads are repeated: repeating a write could save it twice.
  const attempts = /^\s*select\b/i.test(sql) ? 3 : 1;
  for (let attempt = 1; ; attempt++) {
    try {
      const [rows] = await pool.execute(sql, params);
      return rows;
    } catch (error) {
      if (attempt >= attempts || !DROPPED.includes(error.code)) throw error;
    }
  }
}
