import pool from "../config/db";
import { AppError } from "../utils/AppError";

export const createRecruiterProfile = async (
  userId: number,
  companyName: string,
  designation?: string | null
) => {
  const [existing]: any = await pool.query("SELECT id FROM recruiters WHERE user_id = ?", [userId]);
  if (existing.length > 0) throw AppError.conflict("Recruiter profile already exists");

  await pool.query(
    "INSERT INTO recruiters (user_id, company_name, designation) VALUES (?, ?, ?)",
    [userId, companyName, designation ?? null]
  );
  return { message: "Recruiter profile created successfully" };
};

export const getRecruiterProfile = async (userId: number) => {
  const [rows]: any = await pool.query("SELECT * FROM recruiters WHERE user_id = ?", [userId]);
  if (rows.length === 0) throw AppError.notFound("Recruiter profile not found");
  return rows[0];
};

/** Returns the recruiter row id for a user, creating a minimal profile if registration predates it. */
export const ensureRecruiterId = async (userId: number): Promise<number> => {
  const [rows]: any = await pool.query("SELECT id FROM recruiters WHERE user_id = ?", [userId]);
  if (rows.length > 0) return rows[0].id;
  const [res]: any = await pool.query(
    "INSERT INTO recruiters (user_id, company_name) VALUES (?, 'Not specified')",
    [userId]
  );
  return res.insertId;
};
