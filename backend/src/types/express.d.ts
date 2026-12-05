export interface AuthUser {
  id: number;
  email: string;
  role: "student" | "recruiter";
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthUser;
    }
  }
}
