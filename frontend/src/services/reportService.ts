import api from "../api/api";
import type { ReportListItem } from "../types";

export const getMyReports = async () => (await api.get<ReportListItem[]>("/student/reports")).data;
