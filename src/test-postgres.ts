import "dotenv/config";
import { pool } from "./config/postgres.js";

console.log("PGHOST:", process.env.PGHOST);
console.log("PGDATABASE:", process.env.PGDATABASE);
console.log("PGUSER:", process.env.PGUSER);
console.log("PGPASSWORD loaded:", Boolean(process.env.PGPASSWORD));

const client = await pool.connect();

try {
  const res = await client.query(`SELECT VERSION() AS version`);
  console.log("PostgreSQL version:", res.rows[0].version);
} catch (err) {
  throw err;
} finally {
  client.release();
}

await pool.end();
