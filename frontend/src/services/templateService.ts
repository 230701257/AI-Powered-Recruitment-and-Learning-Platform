import api from "../api/api";

export const createTemplate = async (
  title: string,
  roleName: string,
  skills: string,
  totalQuestions: number
) => {

  const response = await api.post(
    "/templates",
    {
      title,
      roleName,
      skills,
      totalQuestions
    }
  );

  return response.data;
};