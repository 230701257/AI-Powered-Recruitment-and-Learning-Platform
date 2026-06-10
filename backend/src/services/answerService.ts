import pool from "../config/db";
import {
  saveInterviewReport
}
from "./reportService";
import {
  evaluateAnswer,
  generateNextQuestion
} from "./aiService";

export const submitAnswer = async (
  interviewId: number,
  questionId: number,
  studentId: number,
  answer: string
) => {

  if (!answer) {
    throw new Error("Answer is required");
  }

  // Get current question

  const [questions]: any =
    await pool.query(
      `
      SELECT *
      FROM interview_questions
      WHERE id = ?
      `,
      [questionId]
    );

  if (questions.length === 0) {
    throw new Error("Question not found");
  }

  const question: any = questions[0];

  // Evaluate answer

  const evaluationText =
    await evaluateAnswer(
      String(question.question_text),
      answer
    );

  if (!evaluationText) {
    throw new Error(
      "Failed to evaluate answer"
    );
  }

  const cleanedEvaluation =
  evaluationText
    .replace(/```json/g, "")
    .replace(/```/g, "")
    .trim();

const evaluation =
  JSON.parse(cleanedEvaluation);

  // Save response

  await pool.query(
    `
    INSERT INTO interview_responses
    (
      interview_id,
      question_id,
      student_id,
      answer_text,
      score,
      ai_feedback
    )
    VALUES (?, ?, ?, ?, ?, ?)
    `,
    [
      interviewId,
      questionId,
      studentId,
      answer,
      evaluation.score,
      evaluation.feedback
    ]
  );

  // Get interview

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
    throw new Error("Interview not found");
  }

  const interview: any =
    interviews[0];

    const currentQuestionNo =
  Number(interview.current_question_no);

const totalQuestions =
  Number(interview.total_questions);

  // Generate next question

  const nextSequence =
  Number(question.sequence_no) + 1;

// Interview completed

if (nextSequence > totalQuestions) {

  await pool.query(
    `
    UPDATE interviews
    SET status = 'completed'
    WHERE id = ?
    `,
    [interviewId]
  );

  await saveInterviewReport(
    interviewId,
    studentId
  );

  return {
    interviewCompleted: true,
    message:
      "Interview completed successfully"
  };
}

// Generate next question

const nextQuestion =
  await generateNextQuestion(
    String(interview.role_name),
    String(question.question_text),
    answer
  );

const [questionResult]: any =
  await pool.query(
    `
    INSERT INTO interview_questions
    (
      interview_id,
      question_text,
      difficulty,
      sequence_no
    )
    VALUES (?, ?, 'medium', ?)
    `,
    [
      interviewId,
      nextQuestion,
      nextSequence
    ]
  );

await pool.query(
  `
  UPDATE interviews
  SET current_question_no = ?
  WHERE id = ?
  `,
  [
    nextSequence,
    interviewId
  ]
);

return {
  interviewCompleted: false,
  score: evaluation.score,
  feedback: evaluation.feedback,
  nextQuestionId:
    questionResult.insertId,
  nextQuestion
};
};