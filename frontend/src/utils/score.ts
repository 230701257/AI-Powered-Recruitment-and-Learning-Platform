export type ScoreColor = "success" | "warning" | "error" | "inherit";

export const scoreColor = (score: number | null | undefined): ScoreColor => {
  if (score === null || score === undefined) return "inherit";
  if (score >= 75) return "success";
  if (score >= 50) return "warning";
  return "error";
};

/** Same thresholds, but with a color name that MUI Chip accepts. */
export const scoreChipColor = (score: number | null | undefined): "success" | "warning" | "error" | "default" => {
  const c = scoreColor(score);
  return c === "inherit" ? "default" : c;
};
