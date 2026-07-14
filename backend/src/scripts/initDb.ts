import { promises as fs } from "fs";
import path from "path";
import { fileURLToPath } from "url";
import mysql from "mysql2/promise";
import { config } from "../config.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

/**
 * Runs schema.sql against the MySQL server defined in .env.
 * Usage: npm run db:init   (from the backend/ folder)
 *
 * This connects WITHOUT selecting a database first (since schema.sql itself
 * creates the database), then executes the whole file as one multi-statement
 * batch. You can also just open schema.sql in MySQL Workbench and run it
 * directly if you'd rather do it by hand.
 */
async function main() {
  const schemaPath = path.join(__dirname, "..", "..", "schema.sql");
  const schemaSql = await fs.readFile(schemaPath, "utf-8");

  const connection = await mysql.createConnection({
    host: config.db.host,
    port: config.db.port,
    user: config.db.user,
    password: config.db.password,
    multipleStatements: true,
  });

  try {
    console.log(`Connecting to MySQL at ${config.db.host}:${config.db.port} ...`);
    await connection.query(schemaSql);
    console.log(`Database "${config.db.database}" and tables are ready.`);
  } finally {
    await connection.end();
  }
}

main().catch((err) => {
  console.error("Failed to initialize database:", err.message);
  process.exit(1);
});
