import pool from "../config/db";
import { AppError } from "../utils/AppError";

export const createStudentProfile = async (userId: number, skills: string, experienceYears: number) => {
  const [existing]: any = await pool.query("SELECT id FROM student_profiles WHERE user_id = ?", [userId]);
  if (existing.length > 0) throw AppError.conflict("Profile already exists");

  await pool.query(
    "INSERT INTO student_profiles (user_id, skills, experience_years) VALUES (?, ?, ?)",
    [userId, skills, experienceYears]
  );
  return { message: "Profile created successfully" };
};

export const getStudentProfile = async (userId: number) => {
  const [profiles]: any = await pool.query(
    `SELECT id, user_id, skills, experience_years, resume_url IS NOT NULL AS has_resume,
            resume_original_name, resume_uploaded_at
     FROM student_profiles WHERE user_id = ?`,
    [userId]
  );
  if (profiles.length === 0) throw AppError.notFound("Profile not found");
  const p = profiles[0];
  return {
    id: p.id,
    userId: p.user_id,
    skills: p.skills ?? "",
    experienceYears: p.experience_years ?? 0,
    hasResume: !!p.has_resume,
    resumeName: p.resume_original_name ?? null,
    resumeUploadedAt: p.resume_uploaded_at ?? null,
  };
};

/** Creates the profile if it does not exist yet (so a resume or edit never silently no-ops). */
export const upsertStudentProfile = async (userId: number, skills: string, experienceYears: number) => {
  await pool.query(
    `INSERT INTO student_profiles (user_id, skills, experience_years) VALUES (?, ?, ?)
     ON DUPLICATE KEY UPDATE skills = VALUES(skills), experience_years = VALUES(experience_years)`,
    [userId, skills, experienceYears]
  );
  return { message: "Profile saved successfully" };
};

export const getReports = async (userId: number) => {
  const [reports]: any = await pool.query(
    `SELECT ir.id, ir.interview_id, ir.overall_score, ir.technical_score, ir.communication_score,
            ir.summary, ir.created_at, i.role_name, i.title, i.status
     FROM interview_reports ir
     JOIN interviews i ON i.id = ir.interview_id
     WHERE ir.student_id = ?
     ORDER BY ir.id DESC`,
    [userId]
  );
  return reports.map((r: any) => ({
    id: r.id,
    interviewId: r.interview_id,
    title: r.title,
    roleName: r.role_name,
    status: r.status,
    overallScore: r.overall_score,
    technicalScore: r.technical_score,
    communicationScore: r.communication_score,
    summary: r.summary,
    createdAt: r.created_at,
  }));
};
