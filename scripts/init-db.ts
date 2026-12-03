import fs from 'fs';
import path from 'path';
import pool from '../src/db';

async function main() {
  const sql = fs.readFileSync(path.join(process.cwd(), 'schema.sql'), 'utf8');
  const statements = sql
    .split(';')
    .map((statement) => statement.trim())
    .filter(Boolean);

  for (const statement of statements) {
    await pool.query(statement);
  }

  const [rows] = await pool.query('SHOW TABLES');
  console.log(JSON.stringify(rows));
  await pool.end();
}

main().catch(async (error) => {
  console.error(error instanceof Error ? error.message : error);
  await pool.end();
  process.exit(1);
});
