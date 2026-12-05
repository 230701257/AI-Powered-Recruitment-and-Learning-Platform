import api from "../api/api";
import type { ResumeRecord, StudentProfile } from "../types";

export const joinInterview = async (interviewCode: string) =>
  (await api.post<{ interviewId: number; resumed?: boolean }>("/templates/join", { interviewCode })).data;

export const getProfile = async (): Promise<StudentProfile | null> => {
  try {
    return (await api.get<StudentProfile>("/student/profile")).data;
  } catch (e: unknown) {
    if ((e as { response?: { status?: number } }).response?.status === 404) return null;
    throw e;
  }
};

export const saveProfile = async (skills: string, experienceYears: number) =>
  (await api.put<{ message: string }>("/student/profile", { skills, experienceYears })).data;

export const getResume = async () => (await api.get<ResumeRecord>("/student/resume")).data;

export const uploadResume = async (file: File) => {
  const form = new FormData();
  form.append("resume", file);
  return (
    await api.post<{ message: string; parsingStatus: "parsed" | "unavailable"; warning?: string }>("/student/resume", form)
  ).data;
};
