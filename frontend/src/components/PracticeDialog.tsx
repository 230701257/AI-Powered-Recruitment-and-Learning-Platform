import { useState } from "react";
import { Alert, Box, Button, CircularProgress, Dialog, DialogActions, DialogContent, DialogTitle, MenuItem, Stack, TextField } from "@mui/material";
import type { Difficulty, PracticeInput } from "../types";

interface Props {
  open: boolean;
  busy: boolean;
  error: string;
  onClose: () => void;
  onStart: (input: PracticeInput) => void;
}

const empty: PracticeInput = {
  roleName: "",
  skills: "",
  optionalSkills: "",
  jobDescription: "",
  experienceLevel: "mid",
  difficulty: "medium",
  totalQuestions: 5,
  durationMinutes: null,
};

const PracticeDialog = ({ open, busy, error, onClose, onStart }: Props) => {
  const [form, setForm] = useState<PracticeInput>(empty);
  const [localError, setLocalError] = useState("");
  const set = <K extends keyof PracticeInput>(k: K, v: PracticeInput[K]) => setForm((f) => ({ ...f, [k]: v }));

  const submit = () => {
    if (form.roleName.trim().length < 2) return setLocalError("Enter the role you are practising for.");
    if (!form.skills.trim()) return setLocalError("Add at least one required skill.");
    if (form.totalQuestions < 1 || form.totalQuestions > 20) return setLocalError("Number of questions must be between 1 and 20.");
    setLocalError("");
    onStart({ ...form, roleName: form.roleName.trim() });
  };

  return (
    <Dialog open={open} onClose={busy ? undefined : onClose} fullWidth maxWidth="sm">
      <DialogTitle>Start a practice interview</DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ pt: 1 }}>
          {(localError || error) && <Alert severity="error">{localError || error}</Alert>}
          <TextField label="Role" placeholder="e.g. Backend Engineer" value={form.roleName} onChange={(e) => set("roleName", e.target.value)} />
          <TextField label="Required skills" placeholder="Node.js, PostgreSQL, System Design" value={form.skills} onChange={(e) => set("skills", e.target.value)} helperText="Comma separated" />
          <TextField label="Optional skills" placeholder="Redis, Docker" value={form.optionalSkills} onChange={(e) => set("optionalSkills", e.target.value)} />
          <TextField label="Job description (optional)" multiline minRows={3} maxRows={8} value={form.jobDescription} onChange={(e) => set("jobDescription", e.target.value)} helperText="Paste a job description to tailor the questions. Your uploaded resume is used automatically." />
          <Box sx={{ display: "grid", gridTemplateColumns: { xs: "repeat(2, minmax(0, 1fr))", sm: "repeat(4, minmax(0, 1fr))" }, gap: 2 }}>
            <TextField select label="Level" value={form.experienceLevel} onChange={(e) => set("experienceLevel", e.target.value)}>
              {["intern", "junior", "mid", "senior", "lead"].map((l) => (
                <MenuItem key={l} value={l} sx={{ textTransform: "capitalize" }}>{l}</MenuItem>
              ))}
            </TextField>
            <TextField select label="Difficulty" value={form.difficulty} onChange={(e) => set("difficulty", e.target.value as Difficulty)}>
              {["easy", "medium", "hard"].map((l) => (
                <MenuItem key={l} value={l} sx={{ textTransform: "capitalize" }}>{l}</MenuItem>
              ))}
            </TextField>
            <TextField type="number" label="Questions" value={form.totalQuestions} onChange={(e) => set("totalQuestions", Number(e.target.value))} slotProps={{ htmlInput: { min: 1, max: 20 } }} />
            <TextField type="number" label="Minutes (optional)" value={form.durationMinutes ?? ""} onChange={(e) => set("durationMinutes", e.target.value === "" ? null : Number(e.target.value))} slotProps={{ htmlInput: { min: 5, max: 240 } }} />
          </Box>
        </Stack>
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2 }}>
        <Button onClick={onClose} disabled={busy}>Cancel</Button>
        <Button variant="contained" onClick={submit} disabled={busy}>
          {busy ? <><CircularProgress size={18} color="inherit" sx={{ mr: 1 }} /> Preparing interview…</> : "Start interview"}
        </Button>
      </DialogActions>
    </Dialog>
  );
};

export default PracticeDialog;
