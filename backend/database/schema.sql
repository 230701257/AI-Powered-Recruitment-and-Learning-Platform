-- AI Recruitment & Learning Platform - MySQL 8 / MariaDB 10.5+ schema.
-- Idempotent: every statement is CREATE TABLE IF NOT EXISTS. Columns added after the
-- first version of the project are patched in by src/db/migrate.ts (never destructive).

CREATE TABLE IF NOT EXISTS users (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(120) NOT NULL,
  email VARCHAR(190) NOT NULL UNIQUE,
  password VARCHAR(255) NOT NULL,
  role VARCHAR(20) NOT NULL DEFAULT 'student',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS student_profiles (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL UNIQUE,
  skills TEXT NULL,
  experience_years INT NULL DEFAULT 0,
  resume_url VARCHAR(255) NULL,
  resume_original_name VARCHAR(255) NULL,
  resume_text MEDIUMTEXT NULL,
  resume_parsed LONGTEXT NULL,
  resume_uploaded_at TIMESTAMP NULL,
  CONSTRAINT fk_sp_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS recruiters (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL UNIQUE,
  company_name VARCHAR(190) NOT NULL,
  designation VARCHAR(120) NULL,
  CONSTRAINT fk_rec_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS interview_templates (
  id INT AUTO_INCREMENT PRIMARY KEY,
  recruiter_id INT NOT NULL,
  title VARCHAR(190) NOT NULL,
  role_name VARCHAR(190) NOT NULL,
  skills TEXT NULL,                       -- required skills (comma separated)
  optional_skills TEXT NULL,
  job_description MEDIUMTEXT NULL,
  experience_level VARCHAR(50) NULL,
  difficulty VARCHAR(20) NOT NULL DEFAULT 'medium',
  duration_minutes INT NULL,
  interview_code VARCHAR(12) NOT NULL UNIQUE,
  total_questions INT NOT NULL DEFAULT 5,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_tpl_rec FOREIGN KEY (recruiter_id) REFERENCES recruiters(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS interviews (
  id INT AUTO_INCREMENT PRIMARY KEY,
  created_by INT NOT NULL,                -- the candidate taking the interview
  title VARCHAR(255) NOT NULL,
  role_name VARCHAR(190) NOT NULL,
  interview_type VARCHAR(20) NOT NULL DEFAULT 'mock',   -- mock | template
  status VARCHAR(20) NOT NULL DEFAULT 'active',         -- active | completed | terminated
  template_id INT NULL,
  total_questions INT NOT NULL DEFAULT 5,
  current_question_no INT NOT NULL DEFAULT 1,
  difficulty VARCHAR(20) NULL,
  duration_minutes INT NULL,
  context_json MEDIUMTEXT NULL,           -- snapshot of role/JD/skills/resume used for this session
  started_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
  completed_at TIMESTAMP NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_int_user FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_int_tpl FOREIGN KEY (template_id) REFERENCES interview_templates(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS interview_questions (
  id INT AUTO_INCREMENT PRIMARY KEY,
  interview_id INT NOT NULL,
  question_text TEXT NOT NULL,
  difficulty VARCHAR(20) NULL,
  skill_focus VARCHAR(120) NULL,
  sequence_no INT NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_question_seq (interview_id, sequence_no),
  CONSTRAINT fk_q_int FOREIGN KEY (interview_id) REFERENCES interviews(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS interview_responses (
  id INT AUTO_INCREMENT PRIMARY KEY,
  interview_id INT NOT NULL,
  question_id INT NOT NULL,
  student_id INT NOT NULL,
  answer_text MEDIUMTEXT NOT NULL,
  score INT NULL,
  ai_feedback TEXT NULL,
  evaluation_json LONGTEXT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_response_question (question_id),
  CONSTRAINT fk_r_int FOREIGN KEY (interview_id) REFERENCES interviews(id) ON DELETE CASCADE,
  CONSTRAINT fk_r_q FOREIGN KEY (question_id) REFERENCES interview_questions(id) ON DELETE CASCADE,
  CONSTRAINT fk_r_user FOREIGN KEY (student_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS interview_reports (
  id INT AUTO_INCREMENT PRIMARY KEY,
  interview_id INT NOT NULL,
  student_id INT NOT NULL,
  technical_score INT NULL,
  communication_score INT NULL,
  confidence_score INT NULL,              -- legacy column, no longer populated (not supportable from text answers)
  overall_score INT NULL,
  strengths TEXT NULL,
  weaknesses TEXT NULL,
  recommendations TEXT NULL,
  summary TEXT NULL,
  report_json LONGTEXT NULL,              -- full structured evaluation
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_report_interview (interview_id),
  CONSTRAINT fk_rep_int FOREIGN KEY (interview_id) REFERENCES interviews(id) ON DELETE CASCADE,
  CONSTRAINT fk_rep_user FOREIGN KEY (student_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ---------------- Module B: learning platform (RAG) ----------------

CREATE TABLE IF NOT EXISTS learning_documents (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  original_name VARCHAR(255) NOT NULL,
  stored_name VARCHAR(255) NOT NULL,
  mime_type VARCHAR(120) NULL,
  size_bytes INT NOT NULL DEFAULT 0,
  status VARCHAR(20) NOT NULL DEFAULT 'processing',     -- processing | ready | failed
  error_message VARCHAR(500) NULL,
  page_count INT NULL,
  chunk_count INT NULL,
  embedding_model VARCHAR(190) NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  KEY idx_doc_user (user_id),
  CONSTRAINT fk_doc_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS learning_conversations (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  title VARCHAR(190) NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  KEY idx_conv_user (user_id),
  CONSTRAINT fk_conv_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS learning_messages (
  id INT AUTO_INCREMENT PRIMARY KEY,
  conversation_id INT NOT NULL,
  role VARCHAR(12) NOT NULL,                            -- user | assistant
  content MEDIUMTEXT NOT NULL,
  sources LONGTEXT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY idx_msg_conv (conversation_id),
  CONSTRAINT fk_msg_conv FOREIGN KEY (conversation_id) REFERENCES learning_conversations(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
