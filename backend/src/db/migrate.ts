import fs from "fs";
import path from "path";
import pool from "../config/db";
import { logger } from "../utils/logger";

/** Columns introduced after the first version of the project (for pre-existing databases). */
const ADDED_COLUMNS: Array<[table: string, column: string, ddl: string]> = [
  ["student_profiles", "resume_original_name", "VARCHAR(255) NULL"],
  ["student_profiles", "resume_text", "MEDIUMTEXT NULL"],
  ["student_profiles", "resume_parsed", "LONGTEXT NULL"],
  ["student_profiles", "resume_uploaded_at", "TIMESTAMP NULL"],
  ["interview_templates", "optional_skills", "TEXT NULL"],
  ["interview_templates", "job_description", "MEDIUMTEXT NULL"],
  ["interview_templates", "difficulty", "VARCHAR(20) NOT NULL DEFAULT 'medium'"],
  ["interview_templates", "duration_minutes", "INT NULL"],
  ["interview_templates", "is_active", "TINYINT(1) NOT NULL DEFAULT 1"],
  ["interview_templates", "created_at", "TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP"],
  ["interviews", "difficulty", "VARCHAR(20) NULL"],
  ["interviews", "duration_minutes", "INT NULL"],
  ["interviews", "context_json", "MEDIUMTEXT NULL"],
  ["interviews", "started_at", "TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP"],
  ["interviews", "completed_at", "TIMESTAMP NULL"],
  ["interview_questions", "skill_focus", "VARCHAR(120) NULL"],
  ["interview_responses", "evaluation_json", "LONGTEXT NULL"],
  ["interview_reports", "summary", "TEXT NULL"],
  ["interview_reports", "report_json", "LONGTEXT NULL"],
  ["interview_reports", "created_at", "TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP"],
];

/** Make legacy NOT NULL score columns nullable (honest "not assessed" instead of fake numbers). */
const MAKE_NULLABLE: Array<[table: string, column: string, type: string]> = [
  ["interview_reports", "communication_score", "INT"],
  ["interview_reports", "confidence_score", "INT"],
  ["interview_responses", "score", "INT"],
];

const columnExists = async (table: string, column: string): Promise<boolean> => {
  const [rows]: any = await pool.query(
    `SELECT 1 FROM information_schema.COLUMNS
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND COLUMN_NAME = ?`,
    [table, column]
  );
  return rows.length > 0;
};

const indexExists = async (table: string, index: string): Promise<boolean> => {
  const [rows]: any = await pool.query(
    `SELECT 1 FROM information_schema.STATISTICS
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND INDEX_NAME = ?`,
    [table, index]
  );
  return rows.length > 0;
};

const splitStatements = (sql: string): string[] =>
  sql
    .split("\n")
    .filter((line) => !line.trim().startsWith("--"))
    .join("\n")
    .split(";")
    .map((s) => s.trim())
    .filter(Boolean);

export const runMigrations = async (): Promise<void> => {
  const schemaPath = path.resolve(__dirname, "../../database/schema.sql");
  const sql = fs.readFileSync(schemaPath, "utf8");

  for (const statement of splitStatements(sql)) {
    await pool.query(statement);
  }

  for (const [table, column, ddl] of ADDED_COLUMNS) {
    if (!(await columnExists(table, column))) {
      await pool.query(`ALTER TABLE \`${table}\` ADD COLUMN \`${column}\` ${ddl}`);
      logger.info(`migration: added ${table}.${column}`);
    }
  }

  for (const [table, column, type] of MAKE_NULLABLE) {
    if (await columnExists(table, column)) {
      await pool.query(`ALTER TABLE \`${table}\` MODIFY COLUMN \`${column}\` ${type} NULL`);
    }
  }

  // Integrity constraints on pre-existing databases (skipped with a warning if data conflicts).
  const uniques: Array<[table: string, index: string, cols: string]> = [
    ["interview_reports", "uq_report_interview", "interview_id"],
    ["interview_responses", "uq_response_question", "question_id"],
    ["interview_questions", "uq_question_seq", "interview_id, sequence_no"],
    ["users", "uq_users_email", "email"],
  ];
  for (const [table, index, cols] of uniques) {
    if (await indexExists(table, index)) continue;
    // an equivalent unique key (e.g. the one declared in CREATE TABLE) may already exist under another name
    try {
      await pool.query(`ALTER TABLE \`${table}\` ADD UNIQUE KEY \`${index}\` (${cols})`);
      logger.info(`migration: added unique key ${index}`);
    } catch (e: any) {
      if (e?.code !== "ER_DUP_KEYNAME") {
        logger.warn(`migration: could not add unique key ${index} on ${table} (existing duplicate rows?)`, e);
      }
    }
  }

  logger.info("Database schema is up to date");
};

if (require.main === module) {
  runMigrations()
    .then(() => pool.end())
    .catch(async (e) => {
      logger.error("Migration failed", e);
      await pool.end();
      process.exit(1);
    });
}
