import { GoogleGenAI } from "@google/genai";

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY!,
});

export const testGemini = async () => {
  try {
    const response =
      await ai.models.generateContent({
        model: "gemini-2.0-flash",
        contents: "Say hello and tell me Gemini is working.",
      });

    return response.text ?? "Gemini responded.";
  } catch (error) {
    console.error("Gemini Error:", error);

    return "Fallback Mode: Gemini unavailable.";
  }
};

export const generateInterviewQuestion = async (
  roleName: string,
  skills: string
) => {

  const prompt = `
You are a senior technical interviewer.

Role:
${roleName}

Candidate Skills:
${skills}

Generate exactly ONE technical interview question.

Return only the question.
`;

  try {
    const response =
      await ai.models.generateContent({
        model: "gemini-2.0-flash",
        contents: prompt,
      });

    return (
      response.text ??
      `Explain the core concepts of ${roleName}.`
    );
  } catch (error) {
    console.error(
      "Question Generation Error:",
      error
    );

    return `Explain the core concepts of ${roleName}.`;
  }
};

export const evaluateAnswer = async (
  question: string,
  answer: string
) => {

  const prompt = `
You are a technical interviewer.

Question:
${question}

Candidate Answer:
${answer}

Evaluate the answer.

Return ONLY raw JSON.

Do not use markdown.

{
  "score": 85,
  "feedback": "Good understanding but missed indexing."
}
`;

  try {
    const response =
      await ai.models.generateContent({
        model: "gemini-2.0-flash",
        contents: prompt,
      });

    return (
      response.text ??
      JSON.stringify({
        score: 75,
        feedback:
          "Fallback evaluation used.",
      })
    );
  } catch (error) {
    console.error(
      "Answer Evaluation Error:",
      error
    );

    return JSON.stringify({
      score: 75,
      feedback:
        "Fallback evaluation used because AI service is temporarily unavailable.",
    });
  }
};

export const generateNextQuestion = async (
  roleName: string,
  previousQuestion: string,
  answer: string
) => {

  const prompt = `
You are a senior interviewer.

Role:
${roleName}

Previous Question:
${previousQuestion}

Candidate Answer:
${answer}

Generate the next interview question.

If the answer is strong,
increase difficulty.

If weak,
reduce difficulty.

Return only the question.
`;

  try {
    const response =
      await ai.models.generateContent({
        model: "gemini-2.0-flash",
        contents: prompt,
      });

    return (
      response.text ??
      "Explain Dependency Injection and its advantages."
    );
  } catch (error) {
    console.error(
      "Next Question Generation Error:",
      error
    );

    return "Explain Dependency Injection and its advantages.";
  }
};