import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import pg from "pg";

const { Pool } = pg;

const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) throw new Error("DATABASE_URL no esta configurado.");

const pool = new Pool({ connectionString: databaseUrl });

async function main() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS "__docustruct_migrations" (
      "name" text PRIMARY KEY,
      "applied_at" timestamp with time zone DEFAULT now() NOT NULL
    )
  `);

  const files = (await readdir("drizzle")).filter((file) => file.endsWith(".sql")).sort();
  for (const file of files) {
    const applied = await pool.query('SELECT 1 FROM "__docustruct_migrations" WHERE "name" = $1', [file]);
    if (applied.rowCount) continue;

    const sql = await readFile(join("drizzle", file), "utf8");
    await pool.query("BEGIN");
    try {
      await pool.query(sql);
      await pool.query('INSERT INTO "__docustruct_migrations" ("name") VALUES ($1)', [file]);
      await pool.query("COMMIT");
      console.info(`Migracion aplicada: ${file}`);
    } catch (error) {
      await pool.query("ROLLBACK");
      throw error;
    }
  }
}

main()
  .finally(() => pool.end())
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
