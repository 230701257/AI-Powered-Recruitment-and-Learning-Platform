import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Alert, Box, Button, Card, CardContent, Chip, CircularProgress, Dialog, DialogActions, DialogContent, DialogContentText, DialogTitle,
  IconButton, MenuItem, Stack, Switch, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, TextField, Tooltip, Typography,
} from "@mui/material";
import AppShell from "../components/AppShell";
import Section from "../components/Section";
import Toast from "../components/Toast";
import type { ToastState } from "../components/Toast";
import { scoreChipColor } from "../utils/score";
import { getAnalytics, getDashboardData } from "../services/dashboardService";
import { createTemplate, deleteTemplate, extractJobDescription, listTemplates, setTemplateActive } from "../services/templateService";
import { apiError } from "../api/api";
import type { Analytics, DashboardRow, Difficulty, Template, TemplateInput } from "../types";

const emptyForm: TemplateInput = {
  title: "",
  roleName: "",
  skills: "",
  optionalSkills: "",
  jobDescription: "",
  experienceLevel: "mid",
  difficulty: "medium",
  durationMinutes: null,
  totalQuestions: 5,
};

const Stat = ({ label, value }: { label: string; value: string | number }) => (
  <Card>
    <CardContent sx={{ py: 2 }}>
      <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 700 }}>{label}</Typography>
      <Typography variant="h4">{value}</Typography>
    </CardContent>
  </Card>
);

const RecruiterDashboard = () => {
  const navigate = useNavigate();
  const jdRef = useRef<HTMLInputElement>(null);

  const [form, setForm] = useState<TemplateInput>(emptyForm);
  const [creating, setCreating] = useState(false);
  const [formError, setFormError] = useState("");
  const [extracting, setExtracting] = useState(false);
  const [newCode, setNewCode] = useState("");

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [analytics, setAnalytics] = useState<Analytics | null>(null);
  const [rows, setRows] = useState<DashboardRow[]>([]);
  const [templates, setTemplates] = useState<Template[]>([]);
  const [toDelete, setToDelete] = useState<Template | null>(null);
  const [toast, setToast] = useState<ToastState | null>(null);

  const set = <K extends keyof TemplateInput>(k: K, v: TemplateInput[K]) => setForm((f) => ({ ...f, [k]: v }));

  const [reloadKey, setReloadKey] = useState(0);
  const load = useCallback(() => setReloadKey((k) => k + 1), []);

  useEffect(() => {
    let active = true;
    Promise.all([getAnalytics(), getDashboardData(), listTemplates()])
      .then(([a, r, t]) => {
        if (!active) return;
        setLoadError("");
        setAnalytics(a);
        setRows(r);
        setTemplates(t);
        setLoading(false);
      })
      .catch((e) => {
        if (!active) return;
        setLoadError(apiError(e, "Could not load the dashboard.").message);
        setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [reloadKey]);

  const handleJdFile = async (file: File | undefined) => {
    if (!file) return;
    setExtracting(true);
    try {
      const r = await extractJobDescription(file);
      set("jobDescription", r.text);
      setToast({ severity: r.truncated ? "warning" : "success", message: r.truncated ? "Job description imported (truncated to 8,000 characters)." : "Job description imported. Review it before creating." });
    } catch (e) {
      setToast({ severity: "error", message: apiError(e, "Could not read that file.").message });
    } finally {
      setExtracting(false);
      if (jdRef.current) jdRef.current.value = "";
    }
  };

  const handleCreate = async () => {
    if (form.title.trim().length < 2) return setFormError("Give the interview a title.");
    if (form.roleName.trim().length < 2) return setFormError("Enter the job role.");
    if (!form.skills.trim()) return setFormError("Add at least one required skill.");
    if (form.totalQuestions < 1 || form.totalQuestions > 20) return setFormError("Questions must be between 1 and 20.");
    setFormError("");
    setCreating(true);
    try {
      const r = await createTemplate({ ...form, title: form.title.trim(), roleName: form.roleName.trim() });
      setNewCode(r.interviewCode);
      setForm(emptyForm);
      setToast({ severity: "success", message: "Interview created. Share the code with candidates." });
      load();
    } catch (e) {
      setFormError(apiError(e, "Could not create the interview.").message);
    } finally {
      setCreating(false);
    }
  };

  const copyCode = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      setToast({ severity: "success", message: `Code ${code} copied.` });
    } catch {
      setToast({ severity: "info", message: `Code: ${code}` });
    }
  };

  const toggleActive = async (t: Template) => {
    try {
      await setTemplateActive(t, !t.isActive);
      load();
    } catch (e) {
      setToast({ severity: "error", message: apiError(e).message });
    }
  };

  const confirmDelete = async () => {
    if (!toDelete) return;
    try {
      const r = await deleteTemplate(toDelete.id);
      setToast({ severity: "success", message: r.message });
      setToDelete(null);
      load();
    } catch (e) {
      setToast({ severity: "error", message: apiError(e).message });
    }
  };

  return (
    <AppShell>
      <Typography variant="h4" sx={{ mb: 0.5 }}>Recruitment</Typography>
      <Typography color="text.secondary" sx={{ mb: 3 }}>Create AI-led interviews, share a code, and review candidate evaluations.</Typography>

      {loadError && <Alert severity="error" sx={{ mb: 2 }} action={<Button color="inherit" size="small" onClick={load}>Retry</Button>}>{loadError}</Alert>}

      <Box sx={{ display: "grid", gridTemplateColumns: { xs: "repeat(2, minmax(0, 1fr))", md: "repeat(4, minmax(0, 1fr))" }, gap: 2, mb: 2 }}>
        <Stat label="Interviews started" value={analytics?.interviewsStarted ?? "–"} />
        <Stat label="Reports generated" value={analytics?.totalCandidates ?? "–"} />
        <Stat label="Average score" value={analytics?.averageScore ?? "–"} />
        <Stat label="Highest score" value={analytics?.highestScore ?? "–"} />
      </Box>

      <Section title="Create interview" subtitle="Questions are generated from the job description, your skills and each candidate's resume.">
        <input ref={jdRef} type="file" hidden accept=".pdf,.docx,.txt" onChange={(e) => void handleJdFile(e.target.files?.[0])} />
        <Stack spacing={2}>
          {formError && <Alert severity="error">{formError}</Alert>}
          <Box sx={{ display: "grid", gridTemplateColumns: { xs: "minmax(0, 1fr)", md: "repeat(2, minmax(0, 1fr))" }, gap: 2 }}>
            <TextField label="Interview title" value={form.title} onChange={(e) => set("title", e.target.value)} />
            <TextField label="Job role" value={form.roleName} onChange={(e) => set("roleName", e.target.value)} />
            <TextField label="Required skills" placeholder="Node.js, PostgreSQL, System Design" value={form.skills} onChange={(e) => set("skills", e.target.value)} helperText="Comma separated" />
            <TextField label="Optional skills" placeholder="Redis, Kubernetes" value={form.optionalSkills} onChange={(e) => set("optionalSkills", e.target.value)} />
          </Box>
          <TextField
            label="Job description"
            multiline minRows={4} maxRows={10}
            value={form.jobDescription}
            onChange={(e) => set("jobDescription", e.target.value)}
            helperText={`${form.jobDescription.length}/8000 characters. Paste text or import a PDF/DOCX/TXT file.`}
            slotProps={{ htmlInput: { maxLength: 8000 } }}
          />
          <Box>
            <Button size="small" variant="outlined" onClick={() => jdRef.current?.click()} disabled={extracting}>
              {extracting ? "Reading file…" : "Import job description file"}
            </Button>
          </Box>
          <Box sx={{ display: "grid", gridTemplateColumns: { xs: "repeat(2, minmax(0, 1fr))", md: "repeat(4, minmax(0, 1fr))" }, gap: 2 }}>
            <TextField select label="Experience level" value={form.experienceLevel} onChange={(e) => set("experienceLevel", e.target.value)}>
              {["intern", "junior", "mid", "senior", "lead"].map((l) => <MenuItem key={l} value={l} sx={{ textTransform: "capitalize" }}>{l}</MenuItem>)}
            </TextField>
            <TextField select label="Difficulty" value={form.difficulty} onChange={(e) => set("difficulty", e.target.value as Difficulty)}>
              {["easy", "medium", "hard"].map((l) => <MenuItem key={l} value={l} sx={{ textTransform: "capitalize" }}>{l}</MenuItem>)}
            </TextField>
            <TextField type="number" label="Number of questions" value={form.totalQuestions} onChange={(e) => set("totalQuestions", Number(e.target.value))} slotProps={{ htmlInput: { min: 1, max: 20 } }} />
            <TextField type="number" label="Time limit (minutes)" value={form.durationMinutes ?? ""} onChange={(e) => set("durationMinutes", e.target.value === "" ? null : Number(e.target.value))} helperText="Optional" slotProps={{ htmlInput: { min: 5, max: 240 } }} />
          </Box>
          <Stack direction={{ xs: "column", sm: "row" }} spacing={2} sx={{ alignItems: { sm: "center" } }}>
            <Button variant="contained" onClick={() => void handleCreate()} disabled={creating} sx={{ alignSelf: "flex-start" }}>
              {creating ? <CircularProgress size={20} color="inherit" /> : "Create interview"}
            </Button>
            {newCode && (
              <Alert severity="success" sx={{ py: 0 }} action={<Button color="inherit" size="small" onClick={() => void copyCode(newCode)}>Copy</Button>}>
                Interview code: <strong>{newCode}</strong>
              </Alert>
            )}
          </Stack>
        </Stack>
      </Section>

      <Box sx={{ height: 16 }} />

      <Section title="Your interviews">
        {loading ? <CircularProgress size={24} /> : templates.length === 0 ? (
          <Typography color="text.secondary">No interviews yet. Create one above to get a shareable code.</Typography>
        ) : (
          <TableContainer>
            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell>Title</TableCell><TableCell>Role</TableCell><TableCell>Code</TableCell>
                  <TableCell>Setup</TableCell><TableCell align="right">Taken</TableCell><TableCell align="center">Open</TableCell><TableCell />
                </TableRow>
              </TableHead>
              <TableBody>
                {templates.map((t) => (
                  <TableRow key={t.id} hover>
                    <TableCell sx={{ fontWeight: 650 }}>{t.title}</TableCell>
                    <TableCell>{t.roleName}</TableCell>
                    <TableCell>
                      <Tooltip title="Copy code"><Chip size="small" label={t.interviewCode} onClick={() => void copyCode(t.interviewCode)} sx={{ fontFamily: "monospace" }} /></Tooltip>
                    </TableCell>
                    <TableCell>
                      <Typography variant="caption" color="text.secondary">
                        {t.totalQuestions} Q · {t.difficulty}{t.durationMinutes ? ` · ${t.durationMinutes} min` : ""} · {t.skills.length} skills
                      </Typography>
                    </TableCell>
                    <TableCell align="right">{t.interviewsTaken ?? 0}</TableCell>
                    <TableCell align="center"><Switch size="small" checked={t.isActive} onChange={() => void toggleActive(t)} /></TableCell>
                    <TableCell align="right"><IconButton size="small" color="error" onClick={() => setToDelete(t)} aria-label="delete interview">✕</IconButton></TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        )}
      </Section>

      <Box sx={{ height: 16 }} />

      <Section title="Candidate reports" subtitle="AI evaluations are decision support, not hiring decisions.">
        {loading ? <CircularProgress size={24} /> : rows.length === 0 ? (
          <Typography color="text.secondary">Reports appear here once candidates finish their interviews.</Typography>
        ) : (
          <TableContainer>
            <Table size="small">
              <TableHead>
                <TableRow><TableCell>Candidate</TableCell><TableCell>Interview</TableCell><TableCell align="center">Score</TableCell><TableCell>Date</TableCell><TableCell /></TableRow>
              </TableHead>
              <TableBody>
                {rows.map((r) => (
                  <TableRow key={r.id} hover>
                    <TableCell>
                      <Typography sx={{ fontWeight: 650 }}>{r.candidateName}</Typography>
                      <Typography variant="caption" color="text.secondary">{r.candidateEmail}</Typography>
                    </TableCell>
                    <TableCell>{r.templateTitle}</TableCell>
                    <TableCell align="center"><Chip size="small" label={r.overallScore === null ? "N/A" : r.overallScore} color={scoreChipColor(r.overallScore)} /></TableCell>
                    <TableCell>{new Date(r.createdAt).toLocaleDateString()}</TableCell>
                    <TableCell align="right"><Button size="small" onClick={() => navigate(`/interview/${r.interviewId}/report`)}>View report</Button></TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        )}
      </Section>

      <Dialog open={!!toDelete} onClose={() => setToDelete(null)}>
        <DialogTitle>Remove this interview?</DialogTitle>
        <DialogContent>
          <DialogContentText>
            {toDelete && (toDelete.interviewsTaken ?? 0) > 0
              ? "Candidates have already taken this interview, so it will be deactivated (their reports are kept) rather than deleted."
              : "The interview and its code will be deleted."}
          </DialogContentText>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setToDelete(null)}>Cancel</Button>
          <Button color="error" onClick={() => void confirmDelete()}>Confirm</Button>
        </DialogActions>
      </Dialog>
      <Toast toast={toast} onClose={() => setToast(null)} />
    </AppShell>
  );
};

export default RecruiterDashboard;
