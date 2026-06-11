import pool from "../config/db";

export const createRecruiterProfile = async (
  userId: number,
  companyName: string,
  designation: string
) => {

  const [existing]: any =
    await pool.query(
      `
      SELECT *
      FROM recruiters
      WHERE user_id = ?
      `,
      [userId]
    );

  if (existing.length > 0) {
    throw new Error(
      "Recruiter profile already exists"
    );
  }

  await pool.query(
    `
    INSERT INTO recruiters
    (
      user_id,
      company_name,
      designation
    )
    VALUES (?, ?, ?)
    `,
    [
      userId,
      companyName,
      designation
    ]
  );

  return {
    message:
      "Recruiter profile created successfully"
  };
};

export const getRecruiterProfile = async (
  userId: number
) => {

  const [recruiters]: any =
    await pool.query(
      `
      SELECT *
      FROM recruiters
      WHERE user_id = ?
      `,
      [userId]
    );

  if (recruiters.length === 0) {
    throw new Error(
      "Recruiter profile not found"
    );
  }

  return recruiters[0];
};