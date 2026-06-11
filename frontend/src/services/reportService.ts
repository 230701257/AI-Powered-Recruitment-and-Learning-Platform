import api from "../api/api";

export const getMyReports = async () => {

  const response =
    await api.get(
      "/students/reports"
    );

  return response.data;
};