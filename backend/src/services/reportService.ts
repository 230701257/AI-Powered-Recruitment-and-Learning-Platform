import pool from "../config/db";
import { env } from "../config/env";
import { AppError } from "../utils/AppError";
import { logger } from "../utils/logger";
import { parseJsonColumn } from "../utils/json";
import type { AuthUser } from "../types/express";
import { InterviewContext, QAItem, ReportAnalysis, generateReportAnalysis } from "./ai/interviewAi";
import { getInterviewForAccess } from "./interviewService";

export const REPORT_DISCLAIMER =
  "This evaluation is AI-generated from the candidate's written answers in this interview only. It is decision support, not a definitive hiring decision, and should be reviewed by a human.";

export interface StoredReport {
  interviewId: number;
  roleName: string;
  status: string;
  generatedAt: string | null;
  overallScore: number | null;
  technicalScore: number | null;
  communicationScore: number | null;
  problemSolvingScore: number | null;
  skillScores: Array<{ skill: string; score: number; questionsAnswered: number; comment: string; evidence: string }>;
  answeredQuestions: number;
  totalQuestions: number;
  terminatedEarly: boolean;
  analysis: ReportAnalysis | null;
  questions: Array<{
    questionNumber: number;
    question: string;
    skill: string | null;
    difficulty: string | null;
    answer: string;
    score: number | null;
    feedback: string | null;
  }>;
  disclaimer: string;
  legacy?: { strengths: string | null; weaknesses: string | null; recommendations: string | null };
}

const inFlight = new Map<number, Promise<void>>();

const avg = (nums: number[]): number | null =>
  nums.length ? Math.round(nums.reduce((a, b) => a + b, 0) / nums.length) : null;

const loadQA = async (interviewId: number) => {
  const [rows]: any = await pool.query(
    `SELECT q.sequence_no, q.question_text, q.skill_focus, q.difficulty,
            r.answer_text, r.score, r.ai_feedback
     FROM interview_questions q
     JOIN interview_responses r ON r.question_id = q.id
     WHERE q.interview_id = ?
     ORDER BY q.sequence_no`,
    [interviewId]
  );
  return rows as any[];
};

const generateAndStore = async (interview: any): Promise<void> => {
  const rows = await loadQA(interview.id);
  if (rows.length === 0) {
    throw AppError.conflict("No questions were answered, so there is nothing to evaluate.", "NO_RESPONSES");
  }
  const ctx = parseJsonColumn<InterviewContext>(interview.context_json);
  if (!ctx) throw AppError.conflict("Interview context is missing", "NO_CONTEXT");

  const qa: QAItem[] = rows.map((r) => ({
    question: r.question_text,
    skill: r.skill_focus,
    difficulty: r.difficulty,
    answer: r.answer_text,
    score: r.score === null ? null : Number(r.score),
    feedback: r.ai_feedback,
  }));
  const terminatedEarly = rows.length < interview.total_questions;

  const analysis = await generateReportAnalysis(ctx, qa, terminatedEarly);

  // Numbers come from the per-answer scores (grounded); the model only supplies qualitative text.
  const scores = qa.map((q) => q.score).filter((s): s is number => s !== null);
  const overall = avg(scores);

  const bySkill = new Map<string, number[]>();
  for (const q of qa) {
    if (q.score === null) continue;
    const key = (q.skill ?? "General").trim() || "General";
    bySkill.set(key, [...(bySkill.get(key) ?? []), q.score]);
  }
  const skillScores = [...bySkill.entries()].map(([skill, list]) => {
    const assessment = analysis.skillAssessments.find((a) => a.skill.toLowerCase() === skill.toLowerCase());
    return {
      skill,
      score: avg(list) ?? 0,
      questionsAnswered: list.length,
      comment: assessment?.comment ?? "",
      evidence: assessment?.evidence ?? "",
    };
  });

  const stored: StoredReport = {
    interviewId: interview.id,
    roleName: interview.role_name,
    status: interview.status,
    generatedAt: new Date().toISOString(),
    overallScore: overall,
    technicalScore: overall,
    communicationScore: analysis.communication.score === null ? null : Math.round(analysis.communication.score),
    problemSolvingScore: analysis.problemSolving.score === null ? null : Math.round(analysis.problemSolving.score),
    skillScores,
    answeredQuestions: rows.length,
    totalQuestions: interview.total_questions,
    terminatedEarly,
    analysis,
    questions: rows.map((r) => ({
      questionNumber: r.sequence_no,
      question: r.question_text,
      skill: r.skill_focus,
      difficulty: r.difficulty,
      answer: r.answer_text,
      score: r.score === null ? null : Number(r.score),
      feedback: r.ai_feedback,
    })),
    disclaimer: REPORT_DISCLAIMER,
  };

  await pool.query(
    `INSERT INTO interview_reports
       (interview_id, student_id, technical_score, communication_score, confidence_score, overall_score,
        strengths, weaknesses, recommendations, summary, report_json)
     VALUES (?, ?, ?, ?, NULL, ?, ?, ?, ?, ?, ?)
     ON DUPLICATE KEY UPDATE interview_id = interview_id`, // concurrent generation: keep first
    [
      interview.id,
      interview.created_by,
      stored.technicalScore,
      stored.communicationScore,
      stored.overallScore,
      analysis.strengths.join("\n"),
      analysis.weaknesses.join("\n"),
      analysis.nextSteps.join("\n"),
      analysis.summary,
      JSON.stringify({ ...stored, model: env.groq.model }),
    ]
  );
};

const readStored = async (interviewId: number): Promise<StoredReport | null> => {
  const [rows]: any = await pool.query("SELECT * FROM interview_reports WHERE interview_id = ?", [interviewId]);
  const row = rows[0];
  if (!row) return null;

  const json = parseJsonColumn<StoredReport>(row.report_json);
  if (json) return json;

  // Report created by the earlier (rule-based) version of the app: expose what exists, honestly flagged.
  const [iv]: any = await pool.query("SELECT role_name, status, total_questions FROM interviews WHERE id = ?", [interviewId]);
  const qa = await loadQA(interviewId);
  return {
    interviewId,
    roleName: iv[0]?.role_name ?? "",
    status: iv[0]?.status ?? "completed",
    generatedAt: row.created_at ? new Date(row.created_at).toISOString() : null,
    overallScore: row.overall_score,
    technicalScore: row.technical_score,
    communicationScore: null,
    problemSolvingScore: null,
    skillScores: [],
    answeredQuestions: qa.length,
    totalQuestions: iv[0]?.total_questions ?? qa.length,
    terminatedEarly: false,
    analysis: null,
    questions: qa.map((r) => ({
      questionNumber: r.sequence_no,
      question: r.question_text,
      skill: r.skill_focus,
      difficulty: r.difficulty,
      answer: r.answer_text,
      score: r.score === null ? null : Number(r.score),
      feedback: r.ai_feedback,
    })),
    disclaimer: REPORT_DISCLAIMER,
    legacy: { strengths: row.strengths, weaknesses: row.weaknesses, recommendations: row.recommendations },
  };
};

/**
 * Returns the persisted report, generating it (once, even under concurrent requests) when the
 * interview has ended and no report exists yet.
 */
export const getOrCreateReport = async (interviewId: number, user: AuthUser): Promise<StoredReport> => {
  const interview = await getInterviewForAccess(interviewId, user);

  const existing = await readStored(interviewId);
  if (existing) return existing;

  if (interview.status === "active") {
    throw AppError.conflict("The interview is still in progress; the report is available once it ends.", "INTERVIEW_ACTIVE");
  }

  let job = inFlight.get(interviewId);
  if (!job) {
    job = generateAndStore(interview).finally(() => inFlight.delete(interviewId));
    inFlight.set(interviewId, job);
  }
  try {
    await job;
  } catch (e) {
    if (!(e instanceof AppError)) logger.error(`Report generation failed for interview ${interviewId}`, e);
    throw e;
  }

  const created = await readStored(interviewId);
  if (!created) throw AppError.unavailable("Report could not be generated. Please retry.", "REPORT_FAILED");
  return created;
};
