import mysql from "mysql2/promise";

// Pool-ul refolosește conexiuni, în loc să deschidă una la fiecare cerere.
// Aplicația se conectează cu utilizatorul dedicat din .env, niciodată cu root.
export const pool = mysql.createPool({
  host: process.env.DB_HOST || "localhost",
  port: Number(process.env.DB_PORT) || 3306,
  user: process.env.DB_USER || "fleettrack",
  password: process.env.DB_PASSWORD || "",
  database: process.env.DB_NAME || "fleettrack",
  charset: "utf8mb4",
  waitForConnections: true,
  connectionLimit: 10,
});
