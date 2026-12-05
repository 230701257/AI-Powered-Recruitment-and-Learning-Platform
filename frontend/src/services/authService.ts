import api from "../api/api";
import type { AuthUser, Role } from "../types";

export const loginUser = async (email: string, password: string) => {
  const { data } = await api.post<{ token: string; user: AuthUser }>("/auth/login", { email, password });
  return data;
};

export const registerUser = async (input: { name: string; email: string; password: string; role: Role; companyName?: string }) => {
  const { data } = await api.post<{ message: string }>("/auth/register", input);
  return data;
};
