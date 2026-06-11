import pool from "../config/db";
import { generateInterviewQuestion }
from "./aiService";

export const startInterview = async (
  userId: number,
  roleName: string,
  skills: string,
  templateId?: number,
  totalQuestions: number = 5
) => {

  const [result]: any =
    await pool.query(
      `
      INSERT INTO interviews
      (
        created_by,
        title,
        role_name,
        interview_type,
        status,
        template_id,
        total_questions
      )
      VALUES
      (?, ?, ?, 'mock', 'active', ?, ?)
      `,
      [
        userId,
        `${roleName} Interview`,
        roleName,
        templateId || null,
        totalQuestions
      ]
    );

  const interviewId =
    result.insertId;

  const question =
    await generateInterviewQuestion(
      roleName,
      skills
    );

  await pool.query(
    `
    INSERT INTO interview_questions
    (
      interview_id,
      question_text,
      sequence_no
    )
    VALUES (?, ?, 1)
    `,
    [
      interviewId,
      question
    ]
  );

  return {
    interviewId,
    firstQuestion: question
  };
};

export const getInterviewById = async (
  interviewId: number
) => {

  const [interviews]: any =
    await pool.query(
      `
      SELECT *
      FROM interviews
      WHERE id = ?
      `,
      [interviewId]
    );

  if (interviews.length === 0) {
    throw new Error(
      "Interview not found"
    );
  }

  return interviews[0];
};

export const getCurrentInterviewState =
async (
  interviewId: number
) => {

  const [interviews]: any =
    await pool.query(
      `
      SELECT *
      FROM interviews
      WHERE id = ?
      `,
      [interviewId]
    );

  if (interviews.length === 0) {
    throw new Error(
      "Interview not found"
    );
  }

  const interview =
    interviews[0];

  const [questions]: any =
    await pool.query(
      `
      SELECT *
      FROM interview_questions
      WHERE interview_id = ?
      ORDER BY sequence_no DESC
      LIMIT 1
      `,
      [interviewId]
    );

  if (questions.length === 0) {
    throw new Error(
      "No questions found"
    );
  }

  const currentQuestion =
    questions[0];

  return {
    interviewId,
    roleName:
      interview.role_name,
    currentQuestionId:
      currentQuestion.id,
    currentQuestion:
      currentQuestion.question_text,
    questionNumber:
      currentQuestion.sequence_no,
    totalQuestions:
      interview.total_questions
  };
};