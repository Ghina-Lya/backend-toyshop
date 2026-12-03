import mysql from 'mysql2/promise';
import dotenv from 'dotenv';

dotenv.config();

const pool = mysql.createPool({
  host: process.env.DB_HOST,
  port: Number(process.env.DB_PORT) || 10693,
  user: process.env.DB_USER || 'avnadmin',
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME || 'db_toko_mainan',
  ssl: { rejectUnauthorized: false },
  waitForConnections: true,
  connectionLimit: 2, 
  queueLimit: 0,
  connectTimeout: 30000,
});

export default pool;