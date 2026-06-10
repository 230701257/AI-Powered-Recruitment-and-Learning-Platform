import pool from "../config/db";
export const generateInterviewReport =
async (
  interviewId: number
) => {

  const [responses]: any =
    await pool.query(
      `
      SELECT *
      FROM interview_responses
      WHERE interview_id = ?
      `,
      [interviewId]
    );

  if (responses.length === 0) {
    throw new Error(
      "No responses found"
    );
  }

  let totalScore = 0;

  for (const response of responses) {
    totalScore +=
      response.score || 0;
  }

  const averageScore =
    Math.round(
      totalScore /
      responses.length
    );

  let recommendation =
    "Rejected";

  if (averageScore >= 80) {
    recommendation =
      "Strong Hire";
  }
  else if (averageScore >= 65) {
    recommendation =
      "Hire";
  }
  else if (averageScore >= 50) {
    recommendation =
      "Consider";
  }

  return {
    interviewId,
    totalQuestions:
      responses.length,
    averageScore,
    recommendation
  };
};



export const saveInterviewReport =
async (
  interviewId: number,
  studentId: number
) => {

  const [responses]: any =
    await pool.query(
      `
      SELECT *
      FROM interview_responses
      WHERE interview_id = ?
      `,
      [interviewId]
    );

  if (responses.length === 0) {
    return;
  }

  let totalScore = 0;

  for (const response of responses) {
    totalScore +=
      Number(response.score || 0);
  }

  const averageScore =
    Math.round(
      totalScore /
      responses.length
    );

  await pool.query(
    `
    INSERT INTO interview_reports
    (
      interview_id,
      student_id,
      technical_score,
      communication_score,
      confidence_score,
      overall_score,
      strengths,
      weaknesses,
      recommendations
    )
    VALUES
    (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `,
    [
      interviewId,
      studentId,
      averageScore,
      70,
      75,
      averageScore,
      "Problem Solving",
      "Needs more interview practice",
      "Continue mock interviews"
    ]
  );
};