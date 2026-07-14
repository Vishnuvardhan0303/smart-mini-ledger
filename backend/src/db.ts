import mysql from "mysql2/promise";
import { config } from "./config.js";

/**
 * A single shared connection pool for the app. Using a pool (rather than one
 * long-lived connection) means concurrent requests each borrow a connection,
 * run their query, and return it — MySQL, not our own code, handles
 * serializing writes safely. This is the SQL equivalent of the write-queue
 * problem you'd otherwise have to solve by hand with file-based storage.
 */
export const pool = mysql.createPool({
  host: config.db.host,
  port: config.db.port,
  user: config.db.user,
  password: config.db.password,
  database: config.db.database,
  waitForConnections: true,
  connectionLimit: 10,
  dateStrings: true,
});

export async function assertDbConnection(): Promise<void> {
  const conn = await pool.getConnection();
  try {
    await conn.query("SELECT 1");
  } finally {
    conn.release();
  }
}
