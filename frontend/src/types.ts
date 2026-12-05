export type Role = "student" | "recruiter";
export type Difficulty = "easy" | "medium" | "hard";

export interface AuthUser {
  id: number;
  name?: string;
  email: string;
  role: Role;
}

export interface Template {
  id: number;
  title: string;
  roleName: string;
  skills: string[];
  optionalSkills: string[];
  jobDescription: string | null;
  experienceLevel: string | null;
  difficulty: Difficulty;
  durationMinutes: number | null;
  totalQuestions: number;
  interviewCode: string;
  isActive: boolean;
  interviewsTaken?: number;
}

export interface TemplateInput {
  title: string;
  roleName: string;
  skills: string;
  optionalSkills: string;
  jobDescription: string;
  experienceLevel: string;
  difficulty: Difficulty;
  durationMinutes: number | null;
  totalQuestions: number;
}

export interface PracticeInput {
  roleName: string;
  skills: string;
  optionalSkills: string;
  jobDescription: string;
  experienceLevel: string;
  difficulty: Difficulty;
  totalQuestions: number;
  durationMinutes: number | null;
}

export interface InterviewSummary {
  id: number;
  title: string;
  roleName: string;
  status: "active" | "completed" | "terminated";
  type: string;
  totalQuestions: number;
  answeredCount: number;
  hasReport: boolean;
  startedAt: string | null;
}

export interface HistoryItem {
  questionNumber: number;
  question: string;
  skillFocus: string | null;
  answer: string;
  score: number | null;
  feedback: string | null;
}

export interface InterviewState {
  interviewId: number;
  roleName: string;
  status: "active" | "completed" | "terminated";
  completed: boolean;
  currentQuestionId: number | null;
  currentQuestion: string | null;
  skillFocus: string | null;
  difficulty: string | null;
  questionNumber: number;
  totalQuestions: number;
  answeredCount: number;
  durationMinutes: number | null;
  remainingSeconds: number | null;
  history: HistoryItem[];
}

export interface AnswerResult {
  interviewCompleted: boolean;
  expired?: boolean;
  message?: string;
  score?: number;
  feedback?: string;
  strengths?: string[];
  gaps?: string[];
  nextQuestionId?: number | null;
  nextQuestion?: string | null;
}

export interface ReportAnalysis {
  summary: string;
  answerQuality: string;
  technicalAssessment: string;
  problemSolving: { score: number | null; notes: string };
  communication: { score: number | null; notes: string };
  skillAssessments: Array<{ skill: string; comment: string; evidence: string }>;
  strengths: string[];
  weaknesses: string[];
  improvementAreas: string[];
  learningTopics: string[];
  nextSteps: string[];
  jobRoleAlignment: { level: "strong" | "moderate" | "partial" | "weak"; reasoning: string };
  evidence: Array<{ questionNumber: number; observation: string }>;
}

export interface Report {
  interviewId: number;
  roleName: string;
  status: string;
  generatedAt: string | null;
  overallScore: number | null;
  technicalScore: number | null;
  communicationScore: number | null;
  problemSolvingScore: number | null;
  skillScores: Array<{ skill: string; score: number; questionsAnswered: number; comment: string; evidence: string }>;
  answeredQuestions: number;
  totalQuestions: number;
  terminatedEarly: boolean;
  analysis: ReportAnalysis | null;
  questions: Array<{
    questionNumber: number;
    question: string;
    skill: string | null;
    difficulty: string | null;
    answer: string;
    score: number | null;
    feedback: string | null;
  }>;
  disclaimer: string;
  legacy?: { strengths: string | null; weaknesses: string | null; recommendations: string | null };
}

export interface ReportListItem {
  id: number;
  interviewId: number;
  title: string;
  roleName: string;
  overallScore: number | null;
  technicalScore: number | null;
  communicationScore: number | null;
  summary: string | null;
  createdAt: string;
}

export interface DashboardRow {
  id: number;
  interviewId: number;
  candidateName: string;
  candidateEmail: string;
  templateTitle: string;
  roleName: string;
  overallScore: number | null;
  summary: string | null;
  createdAt: string;
}

export interface Analytics {
  interviewsStarted: number;
  interviewsEnded: number;
  totalCandidates: number;
  averageScore: number | null;
  highestScore: number | null;
  lowestScore: number | null;
}

export interface ResumeRecord {
  hasResume: boolean;
  originalName: string | null;
  uploadedAt: string | null;
  parsed: {
    summary?: string;
    skills: string[];
    technologies: string[];
    yearsOfExperience?: number | null;
    experience: Array<{ title?: string; company?: string; duration?: string }>;
    education: Array<{ degree?: string; institution?: string; year?: string }>;
    projects: Array<{ name?: string; description?: string }>;
  } | null;
}

export interface StudentProfile {
  skills: string;
  experienceYears: number;
  hasResume: boolean;
  resumeName: string | null;
}

export interface LearningDocument {
  id: number;
  name: string;
  status: "processing" | "ready" | "failed";
  error: string | null;
  pageCount: number | null;
  chunkCount: number | null;
  sizeBytes: number;
  createdAt: string;
}

export interface SourceRef {
  citation: number;
  documentId: number;
  documentName: string;
  page: number | null;
  chunkId: string;
  snippet: string;
  similarity: number;
  cited: boolean;
}

export interface ChatMessage {
  id?: number;
  role: "user" | "assistant";
  content: string;
  sources?: SourceRef[];
  grounded?: boolean;
}

export interface ConversationSummary {
  id: number;
  title: string;
  updatedAt: string;
}
