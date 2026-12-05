import { z } from "zod";
import { toList } from "./utils/json";

const skillList = z
  .union([z.string(), z.array(z.string())])
  .transform((v) => toList(v));

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .nullable()
    .transform((v) => (v ? v : null));

const difficulty = z.enum(["easy", "medium", "hard"]);
const experienceLevel = z.string().trim().max(50).optional().nullable().transform((v) => v || null);
const totalQuestions = z.coerce.number().int().min(1).max(20);
const durationMinutes = z.coerce.number().int().min(5).max(240).optional().nullable();

export const registerSchema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters").max(100),
  email: z.string().trim().toLowerCase().email("Enter a valid email").max(190),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters")
    .max(100)
    .regex(/[A-Za-z]/, "Password must contain a letter")
    .regex(/[0-9]/, "Password must contain a number"),
  role: z.enum(["student", "recruiter"], { message: "Role must be student or recruiter" }),
  companyName: z.string().trim().max(190).optional(),
});

export const loginSchema = z.object({
  email: z.string().trim().min(1, "Email is required").max(190),
  password: z.string().min(1, "Password is required").max(100),
});

export const studentProfileSchema = z.object({
  skills: skillList.transform((l) => l.join(", ")),
  experienceYears: z.coerce.number().min(0).max(60).transform((n) => Math.round(n)),
});

export const recruiterProfileSchema = z.object({
  companyName: z.string().trim().min(1, "Company name is required").max(190),
  designation: z.string().trim().max(120).optional().nullable(),
});

export const createInterviewSchema = z.object({
  roleName: z.string().trim().min(2, "Role is required").max(190),
  skills: skillList.refine((l) => l.length > 0, "Add at least one required skill"),
  optionalSkills: skillList.optional(),
  jobDescription: optionalText(8000),
  experienceLevel,
  difficulty: difficulty.default("medium"),
  totalQuestions: totalQuestions.default(5),
  durationMinutes,
});

export const answerSchema = z.object({
  questionId: z.coerce.number().int().positive("questionId is required"),
  answer: z.string().trim().min(1, "Answer is required").max(6000, "Answer is too long (max 6000 characters)"),
});

export const templateSchema = z.object({
  title: z.string().trim().min(2, "Title is required").max(190),
  roleName: z.string().trim().min(2, "Role is required").max(190),
  skills: skillList.refine((l) => l.length > 0, "Add at least one required skill"),
  optionalSkills: skillList.default([]),
  jobDescription: optionalText(8000),
  experienceLevel,
  difficulty: difficulty.default("medium"),
  durationMinutes,
  totalQuestions: totalQuestions.default(5),
  isActive: z.boolean().optional(),
});

export const joinSchema = z.object({
  interviewCode: z.string().trim().min(4, "Enter the interview code").max(12),
});
