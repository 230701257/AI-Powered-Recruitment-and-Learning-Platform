import pool from "../config/db";
import { ensureRecruiterId } from "./recruiterService";

/** Reports of candidates who took this recruiter's interviews. */
export const getRecruiterDashboard = async (userId: number) => {
  const recruiterId = await ensureRecruiterId(userId);

  const [reports]: any = await pool.query(
    `SELECT ir.id, ir.interview_id, ir.overall_score, ir.technical_score, ir.communication_score,
            ir.summary, ir.created_at,
            u.name, u.email, i.role_name, i.status, it.title
     FROM interview_reports ir
     JOIN users u ON ir.student_id = u.id
     JOIN interviews i ON ir.interview_id = i.id
     JOIN interview_templates it ON i.template_id = it.id
     WHERE it.recruiter_id = ?
     ORDER BY ir.id DESC`,
    [recruiterId]
  );

  return reports.map((r: any) => ({
    id: r.id,
    interviewId: r.interview_id,
    candidateName: r.name,
    candidateEmail: r.email,
    templateTitle: r.title,
    roleName: r.role_name,
    status: r.status,
    overallScore: r.overall_score,
    technicalScore: r.technical_score,
    communicationScore: r.communication_score,
    summary: r.summary,
    createdAt: r.created_at,
  }));
};

export const getAnalytics = async (userId: number) => {
  const recruiterId = await ensureRecruiterId(userId);

  const [rows]: any = await pool.query(
    `SELECT
       COUNT(DISTINCT i.id) AS interviewsStarted,
       SUM(i.status IN ('completed','terminated')) AS interviewsEnded,
       COUNT(ir.id) AS totalCandidates,
       ROUND(AVG(ir.overall_score), 1) AS averageScore,
       MAX(ir.overall_score) AS highestScore,
       MIN(ir.overall_score) AS lowestScore
     FROM interviews i
     JOIN interview_templates it ON i.template_id = it.id
     LEFT JOIN interview_reports ir ON ir.interview_id = i.id
     WHERE it.recruiter_id = ?`,
    [recruiterId]
  );
  const r = rows[0] ?? {};
  return {
    interviewsStarted: Number(r.interviewsStarted ?? 0),
    interviewsEnded: Number(r.interviewsEnded ?? 0),
    totalCandidates: Number(r.totalCandidates ?? 0),
    averageScore: r.averageScore === null || r.averageScore === undefined ? null : Number(r.averageScore),
    highestScore: r.highestScore ?? null,
    lowestScore: r.lowestScore ?? null,
  };
};
