import pool from "../config/db";

export const getRecruiterDashboard =
async (
  userId: number
) => {

  const [recruiters]: any =
    await pool.query(
      `
      SELECT *
      FROM recruiters
      WHERE user_id = ?
      `,
      [userId]
    );

  if (recruiters.length === 0) {
    throw new Error(
      "Recruiter profile not found"
    );
  }

  const recruiterId =
    recruiters[0].id;

 const [reports]: any =
  await pool.query(
    `
    SELECT
      ir.*,
      u.name,
      u.email,
      i.role_name,
      it.title

    FROM interview_reports ir

    JOIN users u
      ON ir.student_id = u.id

    JOIN interviews i
      ON ir.interview_id = i.id

    JOIN interview_templates it
      ON i.template_id = it.id

    WHERE it.recruiter_id = ?

    ORDER BY ir.id DESC
    `,
    [recruiterId]
  );

  return reports;
};

export const getAnalytics = async (
  userId: number
) => {

  const [recruiters]: any =
    await pool.query(
      `
      SELECT *
      FROM recruiters
      WHERE user_id = ?
      `,
      [userId]
    );

  if (recruiters.length === 0) {
    throw new Error(
      "Recruiter profile not found"
    );
  }

  const recruiterId =
    recruiters[0].id;

  const [analytics]: any =
    await pool.query(
      `
      SELECT

      COUNT(ir.id)
      AS totalCandidates,

      ROUND(
        AVG(ir.overall_score),
        2
      )
      AS averageScore,

      MAX(ir.overall_score)
      AS highestScore,

      MIN(ir.overall_score)
      AS lowestScore

      FROM interview_reports ir

      JOIN interviews i
      ON ir.interview_id = i.id

      JOIN interview_templates it
      ON i.template_id = it.id

      WHERE it.recruiter_id = ?
      `,
      [recruiterId]
    );

  return analytics[0];
};