import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
  Alert, Box, Button, Card, CardContent, Chip, CircularProgress, Dialog, DialogActions, DialogContent, DialogContentText, DialogTitle,
  LinearProgress, Stack, TextField, Typography,
} from "@mui/material";
import AppShell from "../components/AppShell";
import { scoreChipColor } from "../utils/score";
import { endInterview, getCurrentQuestion, submitAnswer } from "../services/interviewService";
import { apiError } from "../api/api";
import type { AnswerResult, InterviewState } from "../types";

const MAX_LEN = 6000;

const fmtTime = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

const InterviewPage = () => {
  const { interviewId } = useParams();
  const id = Number(interviewId);
  const navigate = useNavigate();

  const [state, setState] = useState<InterviewState | null>(null);
  const [loadError, setLoadError] = useState("");
  const [answer, setAnswer] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const [feedback, setFeedback] = useState<AnswerResult | null>(null);
  const [remaining, setRemaining] = useState<number | null>(null);
  const [confirmEnd, setConfirmEnd] = useState(false);
  const [ending, setEnding] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);

  const validId = Number.isInteger(id) && id > 0;
  const goReport = useCallback(() => navigate(`/interview/${id}/report`, { replace: true }), [navigate, id]);

  /** Applies a freshly loaded state (or leaves the page if the interview is over). */
  const applyState = useCallback(
    (s: InterviewState) => {
      if (s.completed) {
        if (s.answeredCount > 0) goReport();
        else navigate("/student-dashboard", { replace: true });
        return;
      }
      setState(s);
      setRemaining(s.remainingSeconds);
      setLoadError("");
    },
    [goReport, navigate]
  );

  useEffect(() => {
    if (!validId) return;
    let active = true;
    getCurrentQuestion(id)
      .then((s) => active && applyState(s))
      .catch((e) => active && setLoadError(apiError(e, "Could not load the interview.").message));
    return () => {
      active = false;
    };
  }, [validId, id, applyState]);

  const finish = useCallback(
    async (timeUp = false) => {
      setEnding(true);
      try {
        const r = await endInterview(id);
        if ((r.answeredCount ?? 0) > 0) goReport();
        else navigate("/student-dashboard", { replace: true });
      } catch (e) {
        setSubmitError(apiError(e, timeUp ? "Time is up, but the interview could not be ended." : "Could not end the interview.").message);
        setEnding(false);
      }
      setConfirmEnd(false);
    },
    [id, goReport, navigate]
  );

  // countdown
  useEffect(() => {
    if (remaining === null) return;
    if (remaining <= 0) return;
    const t = setTimeout(() => setRemaining((r) => (r === null ? r : r - 1)), 1000);
    return () => clearTimeout(t);
  }, [remaining]);

  // time is up: end the session so the answered part is still evaluated
  const timeUp = remaining === 0 && !!state && !ending;
  useEffect(() => {
    if (!timeUp) return;
    const t = setTimeout(() => void finish(true), 0);
    return () => clearTimeout(t);
  }, [timeUp, finish]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, [state?.currentQuestionId]);

  const handleSubmit = async () => {
    if (!state?.currentQuestionId) return;
    if (!answer.trim()) {
      setSubmitError("Write an answer before submitting.");
      return;
    }
    setSubmitting(true);
    setSubmitError("");
    try {
      const result = await submitAnswer(id, state.currentQuestionId, answer.trim());
      if (result.interviewCompleted) {
        goReport();
        return;
      }
      setFeedback(result);
      setAnswer("");
      applyState(await getCurrentQuestion(id));
    } catch (e) {
      const err = apiError(e, "Could not submit your answer.");
      // your answer stays in the box so you can simply retry
      setSubmitError(err.code === "AI_UNAVAILABLE" || err.code === "AI_BAD_OUTPUT" ? `${err.message} Your answer was not lost - press Submit to try again.` : err.message);
      if (err.code === "INTERVIEW_ENDED") goReport();
    } finally {
      setSubmitting(false);
    }
  };

  if (!validId || loadError) {
    return (
      <AppShell maxWidth="md">
        <Alert severity="error" action={<Button color="inherit" size="small" onClick={() => navigate("/student-dashboard")}>Back</Button>}>{loadError || "Invalid interview link."}</Alert>
      </AppShell>
    );
  }
  if (!state) {
    return (
      <AppShell maxWidth="md">
        <Box sx={{ textAlign: "center", py: 8 }}><CircularProgress /><Typography color="text.secondary" sx={{ mt: 2 }}>Loading your interview…</Typography></Box>
      </AppShell>
    );
  }

  const progress = (state.answeredCount / state.totalQuestions) * 100;
  const low = remaining !== null && remaining <= 120;

  return (
    <AppShell maxWidth="md">
      <Stack direction="row" spacing={2} sx={{ mb: 1, alignItems: "center", justifyContent: "space-between", flexWrap: "wrap" }}>
        <div>
          <Typography variant="h5">{state.roleName} interview</Typography>
          <Typography variant="body2" color="text.secondary">Question {state.questionNumber} of {state.totalQuestions}</Typography>
        </div>
        <Stack direction="row" spacing={1} sx={{ alignItems: "center" }}>
          {remaining !== null && <Chip label={`⏱ ${fmtTime(remaining)}`} color={low ? "error" : "default"} variant={low ? "filled" : "outlined"} />}
          <Button size="small" color="inherit" onClick={() => setConfirmEnd(true)} disabled={ending}>End interview</Button>
        </Stack>
      </Stack>
      <LinearProgress variant="determinate" value={progress} sx={{ height: 8, borderRadius: 4, mb: 3 }} />

      <Stack spacing={2}>
        {state.history.map((h) => (
          <Box key={h.questionNumber}>
            <Card sx={{ bgcolor: "#f1f2fb" }}>
              <CardContent sx={{ py: 1.5, "&:last-child": { pb: 1.5 } }}>
                <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 700 }}>Q{h.questionNumber}{h.skillFocus ? ` · ${h.skillFocus}` : ""}</Typography>
                <Typography sx={{ fontWeight: 600 }}>{h.question}</Typography>
              </CardContent>
            </Card>
            <Card sx={{ ml: { xs: 2, sm: 6 }, mt: 1 }}>
              <CardContent sx={{ py: 1.5, "&:last-child": { pb: 1.5 } }}>
                <Typography className="answer-text" variant="body2">{h.answer}</Typography>
                {h.feedback && (
                  <Stack direction="row" spacing={1} sx={{ mt: 1, alignItems: "flex-start" }}>
                    <Chip size="small" label={h.score === null ? "N/A" : `${h.score}/100`} color={scoreChipColor(h.score)} />
                    <Typography variant="caption" color="text.secondary">{h.feedback}</Typography>
                  </Stack>
                )}
              </CardContent>
            </Card>
          </Box>
        ))}

        <Card sx={{ borderColor: "primary.light", borderWidth: 2 }}>
          <CardContent>
            <Stack direction="row" spacing={1} sx={{ mb: 1, alignItems: "center" }}>
              <Chip size="small" color="primary" label={`Question ${state.questionNumber}`} />
              {state.skillFocus && <Chip size="small" variant="outlined" label={state.skillFocus} />}
              {state.difficulty && <Chip size="small" variant="outlined" label={state.difficulty} sx={{ textTransform: "capitalize" }} />}
            </Stack>
            <Typography variant="h6" sx={{ mb: 2 }}>{state.currentQuestion}</Typography>
            {submitError && <Alert severity="error" sx={{ mb: 2 }}>{submitError}</Alert>}
            <TextField
              multiline minRows={6} maxRows={16}
              placeholder="Type your answer. Be specific: explain your reasoning, trade-offs and examples."
              value={answer}
              onChange={(e) => setAnswer(e.target.value.slice(0, MAX_LEN))}
              disabled={submitting}
              helperText={`${answer.length}/${MAX_LEN}`}
            />
            <Stack direction="row" spacing={2} sx={{ mt: 2, alignItems: "center" }}>
              <Button variant="contained" size="large" onClick={() => void handleSubmit()} disabled={submitting || !answer.trim()}>
                {submitting ? <><CircularProgress size={18} color="inherit" sx={{ mr: 1 }} />Evaluating…</> : state.questionNumber >= state.totalQuestions ? "Submit final answer" : "Submit answer"}
              </Button>
              {submitting && <Typography variant="body2" color="text.secondary">The AI is reviewing your answer and preparing the next question.</Typography>}
            </Stack>
          </CardContent>
        </Card>
        {feedback && !submitting && state.history.length > 0 && (
          <Alert severity="info" onClose={() => setFeedback(null)}>
            Previous answer scored <strong>{feedback.score}/100</strong>. {feedback.feedback}
          </Alert>
        )}
        <div ref={endRef} />
      </Stack>

      <Dialog open={confirmEnd} onClose={() => setConfirmEnd(false)}>
        <DialogTitle>End the interview now?</DialogTitle>
        <DialogContent>
          <DialogContentText>
            {state.answeredCount > 0
              ? `You have answered ${state.answeredCount} of ${state.totalQuestions} questions. A report will be generated from the questions you answered.`
              : "You haven't answered any questions yet, so no report will be generated."}
          </DialogContentText>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setConfirmEnd(false)}>Keep going</Button>
          <Button color="error" onClick={() => void finish()} disabled={ending}>End interview</Button>
        </DialogActions>
      </Dialog>
    </AppShell>
  );
};

export default InterviewPage;
