import api from "../api/api";
import type { AnswerResult, InterviewState, InterviewSummary, PracticeInput, Report } from "../types";

export const getCurrentQuestion = async (interviewId: number) =>
  (await api.get<InterviewState>(`/interviews/${interviewId}/current`)).data;

export const submitAnswer = async (interviewId: number, questionId: number, answer: string) =>
  (await api.post<AnswerResult>(`/interviews/${interviewId}/answer`, { questionId, answer })).data;

export const endInterview = async (interviewId: number) =>
  (await api.post<{ status: string; answeredCount?: number; message: string }>(`/interviews/${interviewId}/end`)).data;

export const getMyInterviews = async () => (await api.get<InterviewSummary[]>("/interviews")).data;

export const createPracticeInterview = async (input: PracticeInput) =>
  (
    await api.post<{ interviewId: number }>("/interviews", {
      roleName: input.roleName,
      skills: input.skills,
      optionalSkills: input.optionalSkills,
      jobDescription: input.jobDescription,
      experienceLevel: input.experienceLevel,
      difficulty: input.difficulty,
      totalQuestions: input.totalQuestions,
      durationMinutes: input.durationMinutes,
    })
  ).data;

export const getInterviewReport = async (interviewId: number) =>
  (await api.get<Report>(`/interviews/${interviewId}/report`)).data;
