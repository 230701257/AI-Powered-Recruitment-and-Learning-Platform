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
      Number(response.score || 0);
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

  let communicationScore = 60;
  let confidenceScore = 60;

  let strengths = "";
  let weaknesses = "";
  let recommendations = "";

  if (averageScore >= 85) {

    communicationScore = 90;
    confidenceScore = 90;

    strengths =
      "Strong technical knowledge, excellent problem solving";

    weaknesses =
      "Minor improvement areas";

    recommendations =
      "Strong Hire";

  }
  else if (averageScore >= 70) {

    communicationScore = 75;
    confidenceScore = 75;

    strengths =
      "Good technical foundation";

    weaknesses =
      "Needs deeper understanding of advanced concepts";

    recommendations =
      "Hire";

  }
  else if (averageScore >= 50) {

    communicationScore = 65;
    confidenceScore = 65;

    strengths =
      "Basic understanding of concepts";

    weaknesses =
      "Needs more practical experience";

    recommendations =
      "Consider after further assessment";

  }
  else {

    communicationScore = 50;
    confidenceScore = 50;

    strengths =
      "Shows willingness to attempt answers";

    weaknesses =
      "Significant knowledge gaps";

    recommendations =
      "Not Recommended";

  }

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
      communicationScore,
      confidenceScore,
      averageScore,
      strengths,
      weaknesses,
      recommendations
    ]
  );

};