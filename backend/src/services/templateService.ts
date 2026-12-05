import crypto from "crypto";
import pool from "../config/db";
import { AppError } from "../utils/AppError";
import { toList } from "../utils/json";
import { ensureRecruiterId } from "./recruiterService";
import { startInterview } from "./interviewService";

export interface TemplateInput {
  title: string;
  roleName: string;
  skills: string[]; // required
  optionalSkills: string[];
  jobDescription?: string | null;
  experienceLevel?: string | null;
  difficulty: "easy" | "medium" | "hard";
  durationMinutes?: number | null;
  totalQuestions: number;
}

const CODE_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // no ambiguous 0/O/1/I

const generateInterviewCode = (): string => {
  const bytes = crypto.randomBytes(8);
  let code = "";
  for (let i = 0; i < 8; i++) code += CODE_CHARS[bytes[i] % CODE_CHARS.length];
  return code;
};

const mapTemplate = (t: any) => ({
  id: t.id,
  title: t.title,
  roleName: t.role_name,
  skills: toList(t.skills),
  optionalSkills: toList(t.optional_skills),
  jobDescription: t.job_description ?? null,
  experienceLevel: t.experience_level ?? null,
  difficulty: t.difficulty ?? "medium",
  durationMinutes: t.duration_minutes ?? null,
  totalQuestions: t.total_questions,
  interviewCode: t.interview_code,
  isActive: !!t.is_active,
  createdAt: t.created_at ?? null,
  interviewsTaken: t.interviews_taken !== undefined ? Number(t.interviews_taken) : undefined,
});

export const createTemplate = async (userId: number, input: TemplateInput) => {
  const recruiterId = await ensureRecruiterId(userId);

  for (let attempt = 0; attempt < 5; attempt++) {
    const code = generateInterviewCode();
    try {
      const [result]: any = await pool.query(
        `INSERT INTO interview_templates
           (recruiter_id, title, role_name, skills, optional_skills, job_description, experience_level,
            difficulty, duration_minutes, interview_code, total_questions, is_active)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)`,
        [
          recruiterId,
          input.title,
          input.roleName,
          input.skills.join(", "),
          input.optionalSkills.join(", "),
          input.jobDescription ?? null,
          input.experienceLevel ?? null,
          input.difficulty,
          input.durationMinutes ?? null,
          code,
          input.totalQuestions,
        ]
      );
      return { templateId: result.insertId, interviewCode: code };
    } catch (e: any) {
      if (e?.code !== "ER_DUP_ENTRY") throw e; // code collision: try another
    }
  }
  throw new AppError(500, "Could not generate a unique interview code");
};

export const getTemplates = async (userId: number) => {
  const recruiterId = await ensureRecruiterId(userId);
  const [rows]: any = await pool.query(
    `SELECT t.*, (SELECT COUNT(*) FROM interviews i WHERE i.template_id = t.id) AS interviews_taken
     FROM interview_templates t WHERE t.recruiter_id = ? ORDER BY t.id DESC`,
    [recruiterId]
  );
  return rows.map(mapTemplate);
};

const ownedTemplate = async (userId: number, templateId: number) => {
  const recruiterId = await ensureRecruiterId(userId);
  const [rows]: any = await pool.query(
    "SELECT * FROM interview_templates WHERE id = ? AND recruiter_id = ?",
    [templateId, recruiterId]
  );
  if (rows.length === 0) throw AppError.notFound("Interview template not found");
  return rows[0];
};

export const getTemplate = async (userId: number, templateId: number) =>
  mapTemplate(await ownedTemplate(userId, templateId));

export const updateTemplate = async (
  userId: number,
  templateId: number,
  input: TemplateInput & { isActive?: boolean }
) => {
  const existing = await ownedTemplate(userId, templateId);
  await pool.query(
    `UPDATE interview_templates
     SET title = ?, role_name = ?, skills = ?, optional_skills = ?, job_description = ?,
         experience_level = ?, difficulty = ?, duration_minutes = ?, total_questions = ?, is_active = ?
     WHERE id = ?`,
    [
      input.title,
      input.roleName,
      input.skills.join(", "),
      input.optionalSkills.join(", "),
      input.jobDescription ?? null,
      input.experienceLevel ?? null,
      input.difficulty,
      input.durationMinutes ?? null,
      input.totalQuestions,
      input.isActive === undefined ? existing.is_active : input.isActive ? 1 : 0,
      templateId,
    ]
  );
  return { message: "Template updated" };
};

/** Deletes an unused template; deactivates one that already has interviews (keeps candidate history). */
export const deleteTemplate = async (userId: number, templateId: number) => {
  await ownedTemplate(userId, templateId);
  const [cnt]: any = await pool.query("SELECT COUNT(*) AS n FROM interviews WHERE template_id = ?", [templateId]);
  if (Number(cnt[0].n) > 0) {
    await pool.query("UPDATE interview_templates SET is_active = 0 WHERE id = ?", [templateId]);
    return { message: "Template has existing interviews, so it was deactivated instead of deleted", deactivated: true };
  }
  await pool.query("DELETE FROM interview_templates WHERE id = ?", [templateId]);
  return { message: "Template deleted", deactivated: false };
};

export const joinInterviewByCode = async (userId: number, interviewCode: string) => {
  const [templates]: any = await pool.query(
    "SELECT * FROM interview_templates WHERE interview_code = ?",
    [interviewCode.trim().toUpperCase()]
  );
  if (templates.length === 0) throw AppError.notFound("Invalid interview code");
  const template = templates[0];
  if (!template.is_active) throw AppError.conflict("This interview is no longer accepting candidates", "TEMPLATE_INACTIVE");

  // resume an in-progress session for the same template instead of starting a duplicate
  const [existing]: any = await pool.query(
    "SELECT id FROM interviews WHERE created_by = ? AND template_id = ? AND status = 'active' ORDER BY id DESC LIMIT 1",
    [userId, template.id]
  );
  if (existing.length > 0) {
    return { interviewId: existing[0].id, resumed: true };
  }

  const result = await startInterview(userId, {
    roleName: template.role_name,
    requiredSkills: toList(template.skills),
    optionalSkills: toList(template.optional_skills),
    jobDescription: template.job_description,
    experienceLevel: template.experience_level,
    difficulty: template.difficulty ?? "medium",
    totalQuestions: template.total_questions,
    durationMinutes: template.duration_minutes,
    templateId: template.id,
    title: template.title,
  });
  return { ...result, resumed: false };
};
