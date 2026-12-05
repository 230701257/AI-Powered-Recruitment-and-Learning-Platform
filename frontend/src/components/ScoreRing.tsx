import { Box, CircularProgress, Typography } from "@mui/material";
import { scoreColor } from "../utils/score";

interface Props {
  value: number | null;
  size?: number;
  label?: string;
}

/** Circular score gauge; shows "N/A" (not a made-up number) when the score was not assessed. */
const ScoreRing = ({ value, size = 96, label }: Props) => (
  <Box sx={{ textAlign: "center" }}>
    <Box sx={{ position: "relative", display: "inline-flex" }}>
      <CircularProgress variant="determinate" value={100} size={size} thickness={4} sx={{ color: "#e5e7ef", position: "absolute" }} />
      <CircularProgress variant="determinate" value={value ?? 0} size={size} thickness={4} color={scoreColor(value)} />
      <Box sx={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center" }}>
        <Typography variant={size >= 90 ? "h5" : "subtitle1"} sx={{ fontWeight: 800 }}>
          {value === null ? "N/A" : value}
        </Typography>
      </Box>
    </Box>
    {label && (
      <Typography variant="caption" color="text.secondary" sx={{ mt: 0.5, fontWeight: 600, display: "block" }}>
        {label}
      </Typography>
    )}
  </Box>
);

export default ScoreRing;
