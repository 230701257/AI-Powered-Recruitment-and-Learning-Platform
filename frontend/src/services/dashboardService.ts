import api from "../api/api";
import type { Analytics, DashboardRow } from "../types";

export const getDashboardData = async () => (await api.get<DashboardRow[]>("/dashboard")).data;
export const getAnalytics = async () => (await api.get<Analytics>("/dashboard/analytics")).data;
