import pool from "./db";
import { logger } from "../utils/logger";

export const testDbConnection = async (): Promise<boolean> => {
  try {
    const connection = await pool.getConnection();
    connection.release();
    logger.info("MySQL connected");
    return true;
  } catch (error) {
    logger.error("MySQL connection failed", error);
    return false;
  }
};
