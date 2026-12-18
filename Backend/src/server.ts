import dotenv from "dotenv";
import app from "./app";
import { connectDatabase, pool } from "./config/database";

dotenv.config();
const port = Number(process.env.PORT) || 5000;

async function startServer() {
  try {
    await connectDatabase();
    await pool.request().query("SELECT 1 AS connected");
    app.listen(port, () => {
      console.log(`IFM Shop API: http://localhost:${port}`);
      console.log(`Health check: http://localhost:${port}/api/health`);
    });
  } catch (error) {
    console.error("Không thể khởi động Backend. Hãy kiểm tra .env và MySQL.", error);
    process.exit(1);
  }
}
void startServer();
