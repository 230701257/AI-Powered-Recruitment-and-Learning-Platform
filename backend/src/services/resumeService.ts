import pool from "../config/db";
import { AppError } from "../utils/AppError";
import { logger } from "../utils/logger";
import { parseJsonColumn, toList } from "../utils/json";
import { extractDocumentText } from "./documentText";
import { parseResumeText, ResumeSummary } from "./ai/interviewAi";
import { removeFileQuietly, resolveUploadPath, verifyMagicBytes } from "../middleware/uploadMiddleware";

export interface ResumeRecord {
  hasResume: boolean;
  originalName: string | null;
  uploadedAt: string | null;
  parsed: ResumeSummary | null;
  textExcerpt: string | null;
}

export interface ProcessedResume {
  message: string;
  parsed: ResumeSummary | null;
  parsingStatus: "parsed" | "unavailable";
  warning?: string;
  characters: number;
}

/**
 * Validates the uploaded file, extracts its text and (best effort) structured data with Groq,
 * and stores everything on the student's profile. Text extraction failure => upload rejected.
 * AI parsing failure => resume still stored, parsingStatus "unavailable" (never faked).
 */
export const processResumeUpload = async (
  userId: number,
  file: Express.Multer.File
): Promise<ProcessedResume> => {
  try {
    verifyMagicBytes(file.path, file.originalname);
    const doc = await extractDocumentText(file.path, file.originalname);

    if (doc.text.length < 80) {
      throw AppError.badRequest(
        "No readable text found in this resume. Scanned/image-only PDFs are not supported - upload a text-based PDF or DOCX.",
        "EMPTY_DOCUMENT"
      );
    }

    let parsed: ResumeSummary | null = null;
    let warning: string | undefined;
    try {
      parsed = await parseResumeText(doc.text);
    } catch (e) {
      logger.warn("Resume AI parsing unavailable; storing raw text only", e);
      warning = "Resume saved, but automatic skill extraction is temporarily unavailable. Interviews will use the raw resume text.";
    }

    // replace any previous resume file
    const [rows]: any = await pool.query("SELECT resume_url FROM student_profiles WHERE user_id = ?", [userId]);
    const previous: string | null = rows[0]?.resume_url ?? null;

    await pool.query(
      `INSERT INTO student_profiles (user_id, skills, experience_years, resume_url, resume_original_name, resume_text, resume_parsed, resume_uploaded_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, NOW())
       ON DUPLICATE KEY UPDATE
         resume_url = VALUES(resume_url),
         resume_original_name = VALUES(resume_original_name),
         resume_text = VALUES(resume_text),
         resume_parsed = VALUES(resume_parsed),
         resume_uploaded_at = NOW()`,
      [
        userId,
        parsed ? [...parsed.skills, ...parsed.technologies].slice(0, 30).join(", ") : "",
        parsed?.yearsOfExperience ? Math.round(parsed.yearsOfExperience) : 0,
        file.filename,
        file.originalname.slice(0, 255),
        doc.text.slice(0, 200_000),
        parsed ? JSON.stringify(parsed) : null,
      ]
    );

    if (previous && previous !== file.filename) {
      removeFileQuietly(resolveUploadPath("resumes", previous));
      removeFileQuietly(resolveUploadPath("", previous)); // legacy flat uploads/ location
    }

    return {
      message: "Resume uploaded and processed successfully",
      parsed,
      parsingStatus: parsed ? "parsed" : "unavailable",
      warning,
      characters: doc.text.length,
    };
  } catch (e) {
    removeFileQuietly(file.path);
    throw e;
  }
};

export const getResumeRecord = async (userId: number): Promise<ResumeRecord> => {
  const [rows]: any = await pool.query(
    `SELECT resume_url, resume_original_name, resume_uploaded_at, resume_parsed, resume_text
     FROM student_profiles WHERE user_id = ?`,
    [userId]
  );
  const r = rows[0];
  if (!r || !r.resume_url) {
    return { hasResume: false, originalName: null, uploadedAt: null, parsed: null, textExcerpt: null };
  }
  return {
    hasResume: true,
    originalName: r.resume_original_name ?? null,
    uploadedAt: r.resume_uploaded_at ? new Date(r.resume_uploaded_at).toISOString() : null,
    parsed: parseJsonColumn<ResumeSummary>(r.resume_parsed),
    textExcerpt: r.resume_text ? String(r.resume_text).slice(0, 3500) : null,
  };
};

export const getResumeFilePath = async (userId: number): Promise<{ path: string; name: string }> => {
  const [rows]: any = await pool.query(
    "SELECT resume_url, resume_original_name FROM student_profiles WHERE user_id = ?",
    [userId]
  );
  const stored: string | undefined = rows[0]?.resume_url;
  if (!stored) throw AppError.notFound("No resume uploaded");
  return { path: resolveUploadPath("resumes", stored), name: rows[0].resume_original_name ?? stored };
};

export const candidateSkillList = (skills: unknown): string[] => toList(skills, 30);
