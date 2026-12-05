import axios from "axios";
import { clearSession } from "../utils/auth";

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL ?? "http://localhost:5000/api",
  timeout: 90_000, // AI calls (report generation) can take a while
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem("token");
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

api.interceptors.response.use(
  (r) => r,
  (error) => {
    const url: string = error?.config?.url ?? "";
    const isAuthCall = url.startsWith("/auth/");
    if (axios.isAxiosError(error) && error.response?.status === 401 && !isAuthCall) {
      clearSession();
      if (window.location.pathname !== "/") window.location.assign("/");
    }
    return Promise.reject(error);
  }
);

export interface ApiErrorInfo {
  message: string;
  code?: string;
  status?: number;
}

/** Turns any thrown value into a user-presentable message. */
export const apiError = (e: unknown, fallback = "Something went wrong. Please try again."): ApiErrorInfo => {
  if (axios.isAxiosError(e)) {
    if (e.response) {
      const data = e.response.data as { message?: string; code?: string } | undefined;
      return { message: data?.message ?? fallback, code: data?.code, status: e.response.status };
    }
    if (e.code === "ECONNABORTED") return { message: "The request timed out. Please try again." };
    return { message: "Cannot reach the server. Check that the backend is running." };
  }
  return { message: fallback };
};

export default api;
