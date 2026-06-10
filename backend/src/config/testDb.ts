import pool from "./db";

export const testDbConnection = async () => {
  try {
    const connection = await pool.getConnection();

    console.log("✅ MySQL Connected Successfully");

    connection.release();
  } catch (error) {
    console.error("❌ Database Connection Failed");

    console.error(error);
  }
};