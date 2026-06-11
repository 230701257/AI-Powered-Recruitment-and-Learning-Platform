import api from "../api/api";

export const getCurrentQuestion =
async (
  interviewId: number
) => {

  const response =
    await api.get(
      `/interviews/${interviewId}/current`
    );

  return response.data;
};

export const submitAnswer =
async (
  interviewId: number,
  questionId: number,
  answer: string
) => {

  const response =
    await api.post(
      `/interviews/${interviewId}/answer`,
      {
        questionId,
        answer
      }
    );

  return response.data;
};