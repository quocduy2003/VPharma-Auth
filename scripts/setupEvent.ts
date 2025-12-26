import mysql from "mysql2/promise";
import dotenv from "dotenv";

dotenv.config();

const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) {
  console.error("DATABASE_URL is not set in .env");
  process.exit(1);
}

const dbUrl = new URL(databaseUrl);
const DB_USER = dbUrl.username;
const DB_PASSWORD = dbUrl.password;
const DB_HOST = dbUrl.hostname;
const DB_PORT = Number(dbUrl.port) || 3306;
const DB_NAME = dbUrl.pathname.replace("/", "");

async function setupEvent() {
  try {
    const connection = await mysql.createConnection({
      host: DB_HOST,
      user: DB_USER,
      password: DB_PASSWORD,
      database: DB_NAME,
      port: DB_PORT,
    });

    // Bật Event Scheduler
    await connection.query("SET GLOBAL event_scheduler = ON;");

    // Tạo Event TTL (IF NOT EXISTS)
    await connection.query(`
      CREATE EVENT IF NOT EXISTS delete_expired_refresh_tokens
      ON SCHEDULE EVERY 10 MINUTE
      DO
        DELETE FROM RefreshToken WHERE expiresAt < NOW();
    `);

    console.log("TTL Event đã setup xong!");
    await connection.end();
  } catch (err) {
    console.error("Lỗi khi setup TTL Event:", err);
    process.exit(1);
  }
}

// Chạy setup
setupEvent();
