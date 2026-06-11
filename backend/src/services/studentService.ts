import pool from "../config/db";

export const createStudentProfile = async (
  userId: number,
  skills: string,
  experienceYears: number
) => {

  const [existing]: any = await pool.query(
    `
    SELECT *
    FROM student_profiles
    WHERE user_id = ?
    `,
    [userId]
  );

  if (existing.length > 0) {
    throw new Error("Profile already exists");
  }

  await pool.query(
    `
    INSERT INTO student_profiles
    (
      user_id,
      skills,
      experience_years
    )
    VALUES (?, ?, ?)
    `,
    [
      userId,
      skills,
      experienceYears
    ]
  );

  return {
    message: "Profile created successfully"
  };
};

export const getStudentProfile = async (
  userId: number
) => {

  const [profiles]: any = await pool.query(
    `
    SELECT *
    FROM student_profiles
    WHERE user_id = ?
    `,
    [userId]
  );

  if (profiles.length === 0) {
    throw new Error("Profile not found");
  }

  return profiles[0];
};

export const updateStudentProfile = async (
  userId: number,
  skills: string,
  experienceYears: number
) => {

  await pool.query(
    `
    UPDATE student_profiles
    SET
      skills = ?,
      experience_years = ?
    WHERE user_id = ?
    `,
    [
      skills,
      experienceYears,
      userId
    ]
  );

  return {
    message: "Profile updated successfully"
  };
};

export const updateResumeUrl = async (
  userId: number,
  resumeUrl: string
) => {

  await pool.query(
    `
    UPDATE student_profiles
    SET resume_url = ?
    WHERE user_id = ?
    `,
    [
      resumeUrl,
      userId
    ]
  );

  return {
    message:
      "Resume uploaded successfully"
  };
};

export const getReports =
async (
  userId: number
) => {

  const [reports]: any =
    await pool.query(
      `
      SELECT *
      FROM interview_reports
      WHERE student_id = ?
      ORDER BY id DESC
      `,
      [userId]
    );

  return reports;
};