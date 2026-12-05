import pool from "../config/db";
import { AppError } from "../utils/AppError";
import { logger } from "../utils/logger";
import { parseJsonColumn, toList } from "../utils/json";
import type { AuthUser } from "../types/express";
import {
  Difficulty,
  InterviewContext,
  QAItem,
  ResumeSummary,
  evaluateAndPlanNext,
  generateFirstQuestion,
  regenerateNextQuestion,
} from "./ai/interviewAi";

export interface InterviewInput {
  roleName: string;
  requiredSkills: string[];
  optionalSkills?: string[];
  jobDescription?: string | null;
  experienceLevel?: string | null;
  difficulty?: Difficulty;
  totalQuestions?: number;
  durationMinutes?: number | null;
  templateId?: number | null;
  title?: string;
}

// ------------------------------------------------------------------ helpers

const tokens = (s: string): Set<string> =>
  new Set(
    s
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, " ")
      .split(/\s+/)
      .filter((w) => w.length > 3)
  );

/** Jaccard similarity of word sets; used to catch repeated questions. */
export const similarity = (a: string, b: string): number => {
  const A = tokens(a);
  const B = tokens(b);
  if (A.size === 0 || B.size === 0) return 0;
  let inter = 0;
  for (const t of A) if (B.has(t)) inter++;
  return inter / (A.size + B.size - inter);
};

const SIMILARITY_LIMIT = 0.6;

const loadInterviewRow = async (interviewId: number): Promise<any> => {
  const [rows]: any = await pool.query(
    `SELECT i.*, TIMESTAMPDIFF(SECOND, i.started_at, NOW()) AS elapsed_seconds,
            t.recruiter_id AS template_recruiter_id
     FROM interviews i
     LEFT JOIN interview_templates t ON t.id = i.template_id
     WHERE i.id = ?`,
    [interviewId]
  );
  if (rows.length === 0) throw AppError.notFound("Interview not found");
  return rows[0];
};

const recruiterIdForUser = async (userId: number): Promise<number | null> => {
  const [rows]: any = await pool.query("SELECT id FROM recruiters WHERE user_id = ?", [userId]);
  return rows[0]?.id ?? null;
};

/** Candidate (owner) or the recruiter that owns the interview's template may view. */
export const getInterviewForAccess = async (
  interviewId: number,
  user: AuthUser,
  opts: { ownerOnly?: boolean } = {}
): Promise<any> => {
  const interview = await loadInterviewRow(interviewId);
  if (interview.created_by === user.id) return interview;

  if (!opts.ownerOnly && user.role === "recruiter" && interview.template_recruiter_id) {
    const recruiterId = await recruiterIdForUser(user.id);
    if (recruiterId && recruiterId === interview.template_recruiter_id) return interview;
  }
  // do not reveal that the interview exists
  throw AppError.notFound("Interview not found");
};

const buildContext = async (userId: number, input: InterviewInput): Promise<InterviewContext> => {
  const [rows]: any = await pool.query(
    "SELECT skills, resume_parsed, resume_text FROM student_profiles WHERE user_id = ?",
    [userId]
  );
  const profile = rows[0];
  const resume = parseJsonColumn<ResumeSummary>(profile?.resume_parsed);

  return {
    roleName: input.roleName,
    experienceLevel: input.experienceLevel ?? null,
    difficulty: input.difficulty ?? "medium",
    jobDescription: input.jobDescription?.trim() ? input.jobDescription.trim() : null,
    requiredSkills: input.requiredSkills,
    optionalSkills: input.optionalSkills ?? [],
    candidateSkills: toList(profile?.skills),
    resume,
    resumeExcerpt: !resume && profile?.resume_text ? String(profile.resume_text).slice(0, 3500) : null,
    totalQuestions: input.totalQuestions ?? 5,
  };
};

const answeredHistory = async (interviewId: number): Promise<QAItem[]> => {
  const [rows]: any = await pool.query(
    `SELECT q.question_text, q.skill_focus, q.difficulty, r.answer_text, r.score, r.ai_feedback
     FROM interview_questions q
     JOIN interview_responses r ON r.question_id = q.id
     WHERE q.interview_id = ?
     ORDER BY q.sequence_no ASC`,
    [interviewId]
  );
  return rows.map((r: any) => ({
    question: r.question_text,
    skill: r.skill_focus,
    difficulty: r.difficulty,
    answer: r.answer_text,
    score: r.score === null ? null : Number(r.score),
    feedback: r.ai_feedback,
  }));
};

const remainingSeconds = (interview: any): number | null => {
  if (!interview.duration_minutes) return null;
  return Math.max(0, interview.duration_minutes * 60 - Number(interview.elapsed_seconds ?? 0));
};

// ------------------------------------------------------------------ create

export const startInterview = async (userId: number, input: InterviewInput) => {
  const totalQuestions = input.totalQuestions ?? 5;
  const ctx = await buildContext(userId, { ...input, totalQuestions });

  // Generate first (may throw 503) so a failed AI call never leaves an empty interview behind.
  const first = await generateFirstQuestion(ctx);

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const [result]: any = await conn.query(
      `INSERT INTO interviews
         (created_by, title, role_name, interview_type, status, template_id, total_questions,
          current_question_no, difficulty, duration_minutes, context_json, started_at)
       VALUES (?, ?, ?, ?, 'active', ?, ?, 1, ?, ?, ?, NOW())`,
      [
        userId,
        (input.title ?? `${input.roleName} Interview`).slice(0, 255),
        input.roleName.slice(0, 190),
        input.templateId ? "template" : "mock",
        input.templateId ?? null,
        totalQuestions,
        ctx.difficulty,
        input.durationMinutes ?? null,
        JSON.stringify(ctx),
      ]
    );
    const interviewId: number = result.insertId;

    await conn.query(
      `INSERT INTO interview_questions (interview_id, question_text, difficulty, skill_focus, sequence_no)
       VALUES (?, ?, ?, ?, 1)`,
      [interviewId, first.question, first.difficulty, first.skill.slice(0, 120)]
    );
    await conn.commit();

    return {
      interviewId,
      firstQuestion: first.question,
      skillFocus: first.skill,
      totalQuestions,
    };
  } catch (e) {
    await conn.rollback();
    throw e;
  } finally {
    conn.release();
  }
};

// ------------------------------------------------------------------ read

export const getInterviewById = async (interviewId: number, user: AuthUser) => {
  const i = await getInterviewForAccess(interviewId, user);
  return {
    id: i.id,
    title: i.title,
    roleName: i.role_name,
    status: i.status,
    interviewType: i.interview_type,
    totalQuestions: i.total_questions,
    currentQuestionNo: i.current_question_no,
    difficulty: i.difficulty,
    durationMinutes: i.duration_minutes,
    remainingSeconds: i.status === "active" ? remainingSeconds(i) : null,
    startedAt: i.started_at,
    completedAt: i.completed_at,
  };
};

export const getCurrentInterviewState = async (interviewId: number, user: AuthUser) => {
  const interview = await getInterviewForAccess(interviewId, user, { ownerOnly: true });

  const [questions]: any = await pool.query(
    `SELECT q.id, q.question_text, q.skill_focus, q.difficulty, q.sequence_no,
            r.answer_text, r.score, r.ai_feedback
     FROM interview_questions q
     LEFT JOIN interview_responses r ON r.question_id = q.id
     WHERE q.interview_id = ?
     ORDER BY q.sequence_no ASC`,
    [interviewId]
  );

  const answered = questions.filter((q: any) => q.answer_text !== null);
  const pending = questions.find((q: any) => q.answer_text === null);

  return {
    interviewId,
    roleName: interview.role_name,
    status: interview.status,
    completed: interview.status !== "active",
    currentQuestionId: pending?.id ?? null,
    currentQuestion: pending?.question_text ?? null,
    skillFocus: pending?.skill_focus ?? null,
    difficulty: pending?.difficulty ?? null,
    questionNumber: pending?.sequence_no ?? answered.length,
    totalQuestions: interview.total_questions,
    answeredCount: answered.length,
    durationMinutes: interview.duration_minutes,
    remainingSeconds: interview.status === "active" ? remainingSeconds(interview) : null,
    history: answered.map((q: any) => ({
      questionNumber: q.sequence_no,
      question: q.question_text,
      skillFocus: q.skill_focus,
      answer: q.answer_text,
      score: q.score === null ? null : Number(q.score),
      feedback: q.ai_feedback,
    })),
  };
};

export const listMyInterviews = async (userId: number) => {
  const [rows]: any = await pool.query(
    `SELECT i.id, i.title, i.role_name, i.status, i.interview_type, i.total_questions,
            i.current_question_no, i.started_at, i.completed_at,
            (SELECT COUNT(*) FROM interview_responses r WHERE r.interview_id = i.id) AS answered_count,
            (SELECT COUNT(*) FROM interview_reports rp WHERE rp.interview_id = i.id) AS has_report
     FROM interviews i
     WHERE i.created_by = ?
     ORDER BY i.id DESC
     LIMIT 50`,
    [userId]
  );
  return rows.map((r: any) => ({
    id: r.id,
    title: r.title,
    roleName: r.role_name,
    status: r.status,
    type: r.interview_type,
    totalQuestions: r.total_questions,
    answeredCount: Number(r.answered_count),
    hasReport: Number(r.has_report) > 0,
    startedAt: r.started_at,
    completedAt: r.completed_at,
  }));
};

// ------------------------------------------------------------------ answer

export const submitAnswer = async (
  user: AuthUser,
  interviewId: number,
  questionId: number,
  answer: string
) => {
  const interview = await getInterviewForAccess(interviewId, user, { ownerOnly: true });

  if (interview.status !== "active") {
    throw AppError.conflict("This interview has already ended", "INTERVIEW_ENDED");
  }

  // Time limit (grace of 60s for network latency).
  if (interview.duration_minutes && Number(interview.elapsed_seconds) > interview.duration_minutes * 60 + 60) {
    await pool.query(
      "UPDATE interviews SET status = 'terminated', completed_at = NOW() WHERE id = ? AND status = 'active'",
      [interviewId]
    );
    return { interviewCompleted: true, expired: true, message: "The time limit for this interview has passed." };
  }

  const [qRows]: any = await pool.query(
    `SELECT q.*, r.id AS response_id
     FROM interview_questions q
     LEFT JOIN interview_responses r ON r.question_id = q.id
     WHERE q.id = ? AND q.interview_id = ?`,
    [questionId, interviewId]
  );
  const question = qRows[0];
  if (!question) throw AppError.notFound("Question not found for this interview");
  if (question.response_id) throw AppError.conflict("This question has already been answered", "ALREADY_ANSWERED");
  if (question.sequence_no !== interview.current_question_no) {
    throw AppError.conflict("This is not the current question", "NOT_CURRENT_QUESTION");
  }

  const ctx = parseJsonColumn<InterviewContext>(interview.context_json);
  if (!ctx) throw AppError.conflict("Interview context is missing; please start a new interview", "NO_CONTEXT");

  const history = await answeredHistory(interviewId);
  const [allQ]: any = await pool.query(
    "SELECT question_text FROM interview_questions WHERE interview_id = ? ORDER BY sequence_no",
    [interviewId]
  );
  const previousQuestions: string[] = allQ.map((r: any) => r.question_text);

  const coverage: Record<string, number> = {};
  for (const h of history) if (h.skill) coverage[h.skill] = (coverage[h.skill] ?? 0) + 1;
  if (question.skill_focus) coverage[question.skill_focus] = (coverage[question.skill_focus] ?? 0) + 1;

  const questionNumber: number = question.sequence_no;
  const needNext = questionNumber < interview.total_questions;

  // AI work happens before any DB writes: if it fails, nothing is persisted and the candidate can retry.
  const { evaluation, next } = await evaluateAndPlanNext({
    ctx,
    history,
    current: { question: question.question_text, skill: question.skill_focus, difficulty: question.difficulty },
    answer,
    questionNumber,
    needNext,
    coverage,
    previousQuestions,
  });

  let nextQuestion = next;
  if (needNext) {
    if (!nextQuestion) {
      throw AppError.unavailable("The AI did not return a follow-up question. Please resubmit.", "AI_BAD_OUTPUT");
    }
    const tooSimilar = (q: string) => previousQuestions.some((p) => similarity(p, q) > SIMILARITY_LIMIT);
    if (tooSimilar(nextQuestion.question)) {
      logger.warn(`Interview ${interviewId}: repeated question detected, regenerating`);
      const retry = await regenerateNextQuestion({
        ctx,
        questionNumber,
        previousQuestions,
        rejected: nextQuestion.question,
        lastAnswer: answer,
      });
      nextQuestion = retry;
    }
  }

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    await conn.query(
      `INSERT INTO interview_responses
         (interview_id, question_id, student_id, answer_text, score, ai_feedback, evaluation_json)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [interviewId, questionId, user.id, answer, evaluation.score, evaluation.feedback, JSON.stringify(evaluation)]
    );

    let nextQuestionId: number | null = null;
    if (needNext && nextQuestion) {
      const [qr]: any = await conn.query(
        `INSERT INTO interview_questions (interview_id, question_text, difficulty, skill_focus, sequence_no)
         VALUES (?, ?, ?, ?, ?)`,
        [interviewId, nextQuestion.question, nextQuestion.difficulty, nextQuestion.skill.slice(0, 120), questionNumber + 1]
      );
      nextQuestionId = qr.insertId;
      await conn.query("UPDATE interviews SET current_question_no = ? WHERE id = ?", [questionNumber + 1, interviewId]);
    } else {
      await conn.query(
        "UPDATE interviews SET status = 'completed', completed_at = NOW() WHERE id = ?",
        [interviewId]
      );
    }
    await conn.commit();

    return {
      interviewCompleted: !needNext,
      score: evaluation.score,
      feedback: evaluation.feedback,
      strengths: evaluation.strengths,
      gaps: evaluation.gaps,
      nextQuestionId,
      nextQuestion: nextQuestion?.question ?? null,
      nextSkill: nextQuestion?.skill ?? null,
      questionNumber: needNext ? questionNumber + 1 : questionNumber,
      totalQuestions: interview.total_questions,
    };
  } catch (e: any) {
    await conn.rollback();
    if (e?.code === "ER_DUP_ENTRY") {
      throw AppError.conflict("This question has already been answered", "ALREADY_ANSWERED");
    }
    throw e;
  } finally {
    conn.release();
  }
};

// ------------------------------------------------------------------ end early

export const endInterview = async (user: AuthUser, interviewId: number) => {
  const interview = await getInterviewForAccess(interviewId, user, { ownerOnly: true });
  if (interview.status !== "active") {
    return { status: interview.status, message: "Interview already ended" };
  }
  await pool.query(
    "UPDATE interviews SET status = 'terminated', completed_at = NOW() WHERE id = ? AND status = 'active'",
    [interviewId]
  );
  const [cnt]: any = await pool.query(
    "SELECT COUNT(*) AS n FROM interview_responses WHERE interview_id = ?",
    [interviewId]
  );
  return {
    status: "terminated",
    answeredCount: Number(cnt[0].n),
    message: Number(cnt[0].n) > 0 ? "Interview ended. A report will be generated from your answered questions." : "Interview ended before any question was answered.",
  };
};
