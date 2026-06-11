import api from "../api/api";

export const joinInterview =
async (
  interviewCode: string
) => {

  const response =
    await api.post(
      "/templates/join",
      {
        interviewCode
      }
    );

  return response.data;
};

export const getStudentReports =
async () => {

  const response =
    await api.get(
      "/student/reports"
    );

  return response.data;
};