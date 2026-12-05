import type { AuthUser, Role } from "../types";

const decode = (token: string): Record<string, unknown> | null => {
  try {
    const part = token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
    return JSON.parse(decodeURIComponent(escape(atob(part))));
  } catch {
    return null;
  }
};

export const saveSession = (token: string, user?: AuthUser) => {
  localStorage.setItem("token", token);
  if (user) localStorage.setItem("user", JSON.stringify(user));
};

export const clearSession = () => {
  localStorage.removeItem("token");
  localStorage.removeItem("user");
};

/** Returns the signed-in user, or null if there is no valid (unexpired) token. */
export const getAuthUser = (): AuthUser | null => {
  const token = localStorage.getItem("token");
  if (!token) return null;
  const payload = decode(token);
  if (!payload) return null;
  if (typeof payload.exp === "number" && payload.exp * 1000 < Date.now()) {
    clearSession();
    return null;
  }
  const role = payload.role as Role;
  if (role !== "student" && role !== "recruiter") return null;
  let name: string | undefined;
  try {
    name = (JSON.parse(localStorage.getItem("user") ?? "null") as AuthUser | null)?.name;
  } catch {
    name = undefined;
  }
  return { id: Number(payload.id), email: String(payload.email ?? ""), role, name };
};

export const homePathFor = (role: Role) => (role === "recruiter" ? "/recruiter-dashboard" : "/student-dashboard");
