import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Alert, Box, Button, Card, CardContent, Chip, CircularProgress, Divider, LinearProgress, Stack, TextField, Typography } from "@mui/material";
import AppShell from "../components/AppShell";
import Section from "../components/Section";
import Toast from "../components/Toast";
import type { ToastState } from "../components/Toast";
import PracticeDialog from "../components/PracticeDialog";
import { scoreChipColor } from "../utils/score";
import { getResume, getProfile, joinInterview, saveProfile, uploadResume } from "../services/studentDashboardService";
import { createPracticeInterview, getMyInterviews } from "../services/interviewService";
import { getMyReports } from "../services/reportService";
import { apiError } from "../api/api";
import type { InterviewSummary, PracticeInput, ReportListItem, ResumeRecord } from "../types";

const statusChip = (s: InterviewSummary["status"]) =>
  s === "active" ? <Chip size="small" color="primary" label="In progress" /> : s === "completed" ? <Chip size="small" color="success" label="Completed" /> : <Chip size="small" label="Ended early" />;

const StudentDashboard = () => {
  const navigate = useNavigate();
  const fileRef = useRef<HTMLInputElement>(null);

  const [code, setCode] = useState("");
  const [joining, setJoining] = useState(false);
  const [practiceOpen, setPracticeOpen] = useState(false);
  const [practiceBusy, setPracticeBusy] = useState(false);
  const [practiceError, setPracticeError] = useState("");

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [interviews, setInterviews] = useState<InterviewSummary[]>([]);
  const [reports, setReports] = useState<ReportListItem[]>([]);
  const [resume, setResume] = useState<ResumeRecord | null>(null);
  const [skills, setSkills] = useState("");
  const [years, setYears] = useState(0);
  const [uploading, setUploading] = useState(false);
  const [savingProfile, setSavingProfile] = useState(false);
  const [toast, setToast] = useState<ToastState | null>(null);

  const [reloadKey, setReloadKey] = useState(0);
  const load = useCallback(() => setReloadKey((k) => k + 1), []);

  useEffect(() => {
    let active = true;
    Promise.all([getMyInterviews(), getMyReports(), getResume(), getProfile()])
      .then(([ivs, reps, res, prof]) => {
        if (!active) return;
        setLoadError("");
        setInterviews(ivs);
        setReports(reps);
        setResume(res);
        if (prof) {
          setSkills(prof.skills ?? "");
          setYears(prof.experienceYears ?? 0);
        }
        setLoading(false);
      })
      .catch((e) => {
        if (!active) return;
        setLoadError(apiError(e, "Could not load your dashboard.").message);
        setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [reloadKey]);

  const handleJoin = async () => {
    if (code.trim().length < 4) return setToast({ severity: "warning", message: "Enter the interview code from your recruiter." });
    setJoining(true);
    try {
      const r = await joinInterview(code.trim());
      navigate(`/interview/${r.interviewId}`);
    } catch (e) {
      setToast({ severity: "error", message: apiError(e, "Could not join the interview.").message });
    } finally {
      setJoining(false);
    }
  };

  const handlePractice = async (input: PracticeInput) => {
    setPracticeBusy(true);
    setPracticeError("");
    try {
      const r = await createPracticeInterview(input);
      navigate(`/interview/${r.interviewId}`);
    } catch (e) {
      setPracticeError(apiError(e, "Could not start the interview.").message);
    } finally {
      setPracticeBusy(false);
    }
  };

  const handleResume = async (file: File | undefined) => {
    if (!file) return;
    setUploading(true);
    try {
      const r = await uploadResume(file);
      setToast({ severity: r.warning ? "warning" : "success", message: r.warning ?? "Resume processed. Your interviews will now be tailored to it." });
      load();
    } catch (e) {
      setToast({ severity: "error", message: apiError(e, "Resume upload failed.").message });
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  const handleSaveProfile = async () => {
    setSavingProfile(true);
    try {
      await saveProfile(skills, years);
      setToast({ severity: "success", message: "Profile saved." });
    } catch (e) {
      setToast({ severity: "error", message: apiError(e, "Could not save profile.").message });
    } finally {
      setSavingProfile(false);
    }
  };

  const parsed = resume?.parsed;

  return (
    <AppShell>
      <Typography variant="h4" sx={{ mb: 0.5 }}>Your interviews</Typography>
      <Typography color="text.secondary" sx={{ mb: 3 }}>Join a recruiter's interview, or practise with your own role and skills.</Typography>

      {loadError && <Alert severity="error" sx={{ mb: 2 }} action={<Button color="inherit" size="small" onClick={load}>Retry</Button>}>{loadError}</Alert>}

      <Box sx={{ display: "grid", gridTemplateColumns: { xs: "minmax(0, 1fr)", md: "repeat(2, minmax(0, 1fr))" }, gap: 2, mb: 2 }}>
        <Section title="Join an interview" subtitle="Enter the code your recruiter shared with you.">
          <Stack direction={{ xs: "column", sm: "row" }} spacing={1.5}>
            <TextField label="Interview code" value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} onKeyDown={(e) => e.key === "Enter" && void handleJoin()} slotProps={{ htmlInput: { maxLength: 12 } }} />
            <Button variant="contained" onClick={() => void handleJoin()} disabled={joining} sx={{ minWidth: 120 }}>
              {joining ? <CircularProgress size={20} color="inherit" /> : "Join"}
            </Button>
          </Stack>
          <Divider sx={{ my: 2 }}>or</Divider>
          <Button variant="outlined" fullWidth onClick={() => setPracticeOpen(true)}>Start a practice interview</Button>
        </Section>

        <Section title="Resume & profile" subtitle="Your resume personalises every interview you take.">
          <input ref={fileRef} type="file" hidden accept=".pdf,.docx" onChange={(e) => void handleResume(e.target.files?.[0])} />
          <Stack direction="row" spacing={1.5} sx={{ mb: 1.5, alignItems: "center" }}>
            <Button variant="outlined" onClick={() => fileRef.current?.click()} disabled={uploading}>
              {uploading ? "Processing…" : resume?.hasResume ? "Replace resume" : "Upload resume (PDF/DOCX)"}
            </Button>
            {resume?.hasResume && <Typography variant="body2" color="text.secondary" noWrap>{resume.originalName}</Typography>}
          </Stack>
          {uploading && <LinearProgress sx={{ mb: 1.5 }} />}
          {resume?.hasResume && !parsed && <Alert severity="info" sx={{ mb: 1.5 }}>Resume saved. Skill extraction wasn't available, so the raw text is used for interviews.</Alert>}
          {parsed && (
            <Box sx={{ mb: 1.5 }}>
              <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 700 }}>Detected from your resume</Typography>
              <Stack direction="row" useFlexGap spacing={0.75} sx={{ mt: 0.75, flexWrap: "wrap" }}>
                {[...new Set([...parsed.skills, ...parsed.technologies])].slice(0, 16).map((s) => <Chip key={s} size="small" label={s} variant="outlined" />)}
              </Stack>
              <Typography variant="caption" color="text.secondary" sx={{ mt: 0.75, display: "block" }}>
                {parsed.experience.length} role(s) · {parsed.projects.length} project(s) · {parsed.education.length} education entr{parsed.education.length === 1 ? "y" : "ies"}
              </Typography>
            </Box>
          )}
          <Stack direction={{ xs: "column", sm: "row" }} spacing={1.5}>
            <TextField label="Skills" value={skills} onChange={(e) => setSkills(e.target.value)} />
            <TextField label="Years of experience" type="number" value={years} onChange={(e) => setYears(Math.max(0, Number(e.target.value)))} sx={{ maxWidth: { sm: 180 } }} />
            <Button variant="outlined" onClick={() => void handleSaveProfile()} disabled={savingProfile}>Save</Button>
          </Stack>
        </Section>
      </Box>

      <Box sx={{ display: "grid", gridTemplateColumns: { xs: "minmax(0, 1fr)", md: "repeat(2, minmax(0, 1fr))" }, gap: 2 }}>
        <Section title="My interviews">
          {loading ? <CircularProgress size={24} /> : interviews.length === 0 ? (
            <Typography color="text.secondary">No interviews yet. Join one with a code or start a practice interview.</Typography>
          ) : (
            <Stack spacing={1.25}>
              {interviews.slice(0, 8).map((i) => (
                <Card key={i.id}>
                  <CardContent sx={{ py: 1.5, "&:last-child": { pb: 1.5 }, display: "flex", gap: 1.5, alignItems: "center", flexWrap: "wrap" }}>
                    <Box sx={{ flexGrow: 1, minWidth: 160 }}>
                      <Typography sx={{ fontWeight: 650 }}>{i.title}</Typography>
                      <Typography variant="caption" color="text.secondary">{i.answeredCount}/{i.totalQuestions} answered · {i.type === "template" ? "Recruiter interview" : "Practice"}</Typography>
                    </Box>
                    {statusChip(i.status)}
                    {i.status === "active" ? (
                      <Button size="small" variant="contained" onClick={() => navigate(`/interview/${i.id}`)}>Continue</Button>
                    ) : i.answeredCount > 0 ? (
                      <Button size="small" variant="outlined" onClick={() => navigate(`/interview/${i.id}/report`)}>View report</Button>
                    ) : null}
                  </CardContent>
                </Card>
              ))}
            </Stack>
          )}
        </Section>

        <Section title="My reports">
          {loading ? <CircularProgress size={24} /> : reports.length === 0 ? (
            <Typography color="text.secondary">Reports appear here after you finish an interview.</Typography>
          ) : (
            <Stack spacing={1.25}>
              {reports.slice(0, 8).map((r) => (
                <Card key={r.id} sx={{ cursor: "pointer" }} onClick={() => navigate(`/interview/${r.interviewId}/report`)}>
                  <CardContent sx={{ py: 1.5, "&:last-child": { pb: 1.5 }, display: "flex", gap: 1.5, alignItems: "center" }}>
                    <Box sx={{ flexGrow: 1 }}>
                      <Typography sx={{ fontWeight: 650 }}>{r.title}</Typography>
                      <Typography variant="caption" color="text.secondary">{new Date(r.createdAt).toLocaleDateString()}</Typography>
                    </Box>
                    <Chip label={r.overallScore === null ? "N/A" : `${r.overallScore}/100`} color={scoreChipColor(r.overallScore)} />
                  </CardContent>
                </Card>
              ))}
            </Stack>
          )}
        </Section>
      </Box>

      <PracticeDialog open={practiceOpen} busy={practiceBusy} error={practiceError} onClose={() => setPracticeOpen(false)} onStart={(i) => void handlePractice(i)} />
      <Toast toast={toast} onClose={() => setToast(null)} />
    </AppShell>
  );
};

export default StudentDashboard;
