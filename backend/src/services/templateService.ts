import pool from "../config/db";
import { startInterview }
from "./interviewService";
const generateInterviewCode = () => {

  const chars =
    "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";

  let code = "";

  for (let i = 0; i < 6; i++) {
    code += chars.charAt(
      Math.floor(Math.random() * chars.length)
    );
  }

  return code;
};

export const createTemplate = async (
  userId: number,
  title: string,
  roleName: string,
  skills: string,
  experienceLevel: string,
  totalQuestions: number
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

  const interviewCode =
    generateInterviewCode();

  const [result]: any =
  await pool.query(
    `
    INSERT INTO interview_templates
    (
      recruiter_id,
      title,
      role_name,
      skills,
      experience_level,
      interview_code,
      total_questions
    )
    VALUES (?, ?, ?, ?, ?, ?, ?)
    `,
    [
      recruiterId,
      title,
      roleName,
      skills,
      experienceLevel,
      interviewCode,
      totalQuestions
    ]
  );

  return {
    templateId:
      result.insertId,
    interviewCode
  };
};

export const getTemplates = async (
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

  const [templates]: any =
    await pool.query(
      `
      SELECT *
      FROM interview_templates
      WHERE recruiter_id = ?
      ORDER BY id DESC
      `,
      [recruiterId]
    );

  return templates;
};

export const joinInterviewByCode =
async (
  userId: number,
  interviewCode: string
) => {

  const [templates]: any =
    await pool.query(
      `
      SELECT *
      FROM interview_templates
      WHERE interview_code = ?
      `,
      [interviewCode]
    );

  if (templates.length === 0) {
    throw new Error(
      "Invalid interview code"
    );
  }

  const template =
    templates[0];

  const result =
  await startInterview(
  userId,
  template.role_name,
  template.skills,
  template.id,
  template.total_questions
);

  return result;
};