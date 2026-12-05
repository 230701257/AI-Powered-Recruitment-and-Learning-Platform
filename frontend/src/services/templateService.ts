import api from "../api/api";
import type { Template, TemplateInput } from "../types";

export const createTemplate = async (input: TemplateInput) =>
  (await api.post<{ templateId: number; interviewCode: string }>("/templates", input)).data;

export const listTemplates = async () => (await api.get<Template[]>("/templates")).data;

export const setTemplateActive = async (t: Template, isActive: boolean) =>
  (
    await api.put(`/templates/${t.id}`, {
      title: t.title,
      roleName: t.roleName,
      skills: t.skills,
      optionalSkills: t.optionalSkills,
      jobDescription: t.jobDescription,
      experienceLevel: t.experienceLevel,
      difficulty: t.difficulty,
      durationMinutes: t.durationMinutes,
      totalQuestions: t.totalQuestions,
      isActive,
    })
  ).data;

export const deleteTemplate = async (id: number) =>
  (await api.delete<{ message: string; deactivated: boolean }>(`/templates/${id}`)).data;

export const extractJobDescription = async (file: File) => {
  const form = new FormData();
  form.append("file", file);
  return (await api.post<{ text: string; truncated: boolean }>("/templates/extract-jd", form)).data;
};
