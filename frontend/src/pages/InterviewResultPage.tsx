import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
  Accordion, AccordionDetails, AccordionSummary, Alert, Box, Button, Card, CardContent, Chip, CircularProgress, LinearProgress, Stack, Typography,
} from "@mui/material";
import AppShell from "../components/AppShell";
import Section from "../components/Section";
import ScoreRing from "../components/ScoreRing";
import { scoreChipColor, scoreColor } from "../utils/score";
import { getInterviewReport } from "../services/interviewService";
import { apiError } from "../api/api";
import { getAuthUser, homePathFor } from "../utils/auth";
import type { Report } from "../types";

const alignColor = { strong: "success", moderate: "primary", partial: "warning", weak: "error" } as const;

const BulletList = ({ items, empty }: { items: string[]; empty: string }) =>
  items.length === 0 ? (
    <Typography variant="body2" color="text.secondary">{empty}</Typography>
  ) : (
    <Box component="ul" sx={{ m: 0, pl: 2.5, "& li": { mb: 0.75 } }}>
      {items.map((t, i) => <li key={i}><Typography variant="body2">{t}</Typography></li>)}
    </Box>
  );

const splitLines = (s: string | null | undefined) => (s ?? "").split("\n").map((x) => x.trim()).filter(Boolean);

const InterviewResultPage = () => {
  const { interviewId } = useParams();
  const id = Number(interviewId);
  const navigate = useNavigate();
  const user = getAuthUser();
  const back = user ? homePathFor(user.role) : "/";

  const [report, setReport] = useState<Report | null>(null);
  const [error, setError] = useState<{ message: string; code?: string } | null>(null);
  const [loading, setLoading] = useState(true);

  const validId = Number.isInteger(id) && id > 0;

  const [reloadKey, setReloadKey] = useState(0);
  const retry = () => {
    setLoading(true);
    setError(null);
    setReloadKey((k) => k + 1);
  };

  useEffect(() => {
    if (!validId) return;
    let active = true;
    getInterviewReport(id)
      .then((r) => {
        if (!active) return;
        setReport(r);
        setError(null);
        setLoading(false);
      })
      .catch((e) => {
        if (!active) return;
        setError(apiError(e, "Could not load the report."));
        setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [validId, id, reloadKey]);

  if (!validId) {
    return (
      <AppShell maxWidth="md">
        <Alert severity="error">Invalid report link.</Alert>
      </AppShell>
    );
  }

  if (loading) {
    return (
      <AppShell maxWidth="md">
        <Box sx={{ textAlign: "center", py: 8 }}>
          <CircularProgress />
          <Typography variant="h6" sx={{ mt: 2 }}>Generating the evaluation…</Typography>
          <Typography color="text.secondary">The AI is reviewing every answer. This can take up to a minute.</Typography>
          <LinearProgress sx={{ mt: 3, maxWidth: 320, mx: "auto" }} />
        </Box>
      </AppShell>
    );
  }

  if (error || !report) {
    const active = error?.code === "INTERVIEW_ACTIVE";
    return (
      <AppShell maxWidth="md">
        <Alert
          severity={active ? "info" : "error"}
          action={
            active ? <Button color="inherit" size="small" onClick={() => navigate(`/interview/${id}`)}>Continue interview</Button>
            : error?.code === "AI_UNAVAILABLE" || error?.code === "AI_BAD_OUTPUT" ? <Button color="inherit" size="small" onClick={retry}>Retry</Button>
            : <Button color="inherit" size="small" onClick={() => navigate(back)}>Back</Button>
          }
        >
          {error?.message ?? "Report unavailable."}
        </Alert>
      </AppShell>
    );
  }

  const a = report.analysis;
  const legacy = report.legacy;

  return (
    <AppShell maxWidth="md">
      <Button size="small" color="inherit" onClick={() => navigate(back)} sx={{ mb: 1 }}>← Back to dashboard</Button>
      <Typography variant="h4" sx={{ mb: 0.5 }}>Interview evaluation</Typography>
      <Stack direction="row" spacing={1} sx={{ mb: 3, flexWrap: "wrap", alignItems: "center" }} useFlexGap>
        <Typography color="text.secondary">{report.roleName}</Typography>
        <Chip size="small" label={`${report.answeredQuestions}/${report.totalQuestions} questions answered`} variant="outlined" />
        {report.terminatedEarly && <Chip size="small" color="warning" label="Ended early" />}
        {a && <Chip size="small" color={alignColor[a.jobRoleAlignment.level]} label={`Role alignment: ${a.jobRoleAlignment.level}`} />}
      </Stack>

      <Card sx={{ mb: 2 }}>
        <CardContent sx={{ p: { xs: 2, sm: 3 } }}>
          <Box sx={{ display: "grid", gridTemplateColumns: { xs: "repeat(2, minmax(0, 1fr))", sm: "repeat(4, minmax(0, 1fr))" }, gap: 3, justifyItems: "center" }}>
            <ScoreRing value={report.overallScore} size={110} label="Overall" />
            <ScoreRing value={report.technicalScore} label="Technical" />
            <ScoreRing value={report.problemSolvingScore} label="Problem solving" />
            <ScoreRing value={report.communicationScore} label="Communication" />
          </Box>
          {(report.communicationScore === null || report.problemSolvingScore === null) && (
            <Typography variant="caption" color="text.secondary" sx={{ mt: 2, textAlign: "center", display: "block" }}>
              N/A means the written answers didn't provide enough evidence to assess that area.
            </Typography>
          )}
          {a && <Typography sx={{ mt: 3 }}>{a.summary}</Typography>}
          {!a && legacy && <Alert severity="info" sx={{ mt: 3 }}>This report was generated by an earlier version of the platform and has no detailed AI analysis.</Alert>}
        </CardContent>
      </Card>

      <Stack spacing={2}>
        {report.skillScores.length > 0 && (
          <Section title="Skill-wise performance">
            <Stack spacing={2}>
              {report.skillScores.map((s) => (
                <Box key={s.skill}>
                  <Stack direction="row" sx={{ justifyContent: "space-between", mb: 0.5 }}>
                    <Typography sx={{ fontWeight: 650 }}>{s.skill} <Typography component="span" variant="caption" color="text.secondary">({s.questionsAnswered} question{s.questionsAnswered === 1 ? "" : "s"})</Typography></Typography>
                    <Chip size="small" label={`${s.score}/100`} color={scoreChipColor(s.score)} />
                  </Stack>
                  <LinearProgress variant="determinate" value={s.score} color={scoreColor(s.score) === "inherit" ? "primary" : scoreColor(s.score)} sx={{ height: 8, borderRadius: 4 }} />
                  {s.comment && <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>{s.comment}{s.evidence ? ` (${s.evidence})` : ""}</Typography>}
                </Box>
              ))}
            </Stack>
          </Section>
        )}

        {a && (
          <>
            <Box sx={{ display: "grid", gridTemplateColumns: { xs: "minmax(0, 1fr)", md: "repeat(2, minmax(0, 1fr))" }, gap: 2 }}>
              <Section title="Strengths"><BulletList items={a.strengths} empty="No clear strengths were evidenced." /></Section>
              <Section title="Weaknesses"><BulletList items={a.weaknesses} empty="No clear weaknesses were evidenced." /></Section>
            </Box>
            <Section title="Assessment">
              <Stack spacing={1.5}>
                {a.technicalAssessment && <div><Typography variant="subtitle2">Technical competency</Typography><Typography variant="body2">{a.technicalAssessment}</Typography></div>}
                {a.answerQuality && <div><Typography variant="subtitle2">Answer quality</Typography><Typography variant="body2">{a.answerQuality}</Typography></div>}
                {a.problemSolving.notes && <div><Typography variant="subtitle2">Problem solving</Typography><Typography variant="body2">{a.problemSolving.notes}</Typography></div>}
                {a.communication.notes && <div><Typography variant="subtitle2">Communication</Typography><Typography variant="body2">{a.communication.notes}</Typography></div>}
                {a.jobRoleAlignment.reasoning && <div><Typography variant="subtitle2">Job-role alignment</Typography><Typography variant="body2">{a.jobRoleAlignment.reasoning}</Typography></div>}
              </Stack>
            </Section>
            <Box sx={{ display: "grid", gridTemplateColumns: { xs: "minmax(0, 1fr)", md: "repeat(2, minmax(0, 1fr))" }, gap: 2 }}>
              <Section title="Areas for improvement"><BulletList items={a.improvementAreas} empty="None identified." /></Section>
              <Section title="Recommended next steps"><BulletList items={a.nextSteps} empty="None identified." /></Section>
            </Box>
            {a.learningTopics.length > 0 && (
              <Section title="Suggested learning topics">
                <Stack direction="row" useFlexGap spacing={1} sx={{ flexWrap: "wrap" }}>
                  {a.learningTopics.map((t) => <Chip key={t} label={t} color="primary" variant="outlined" />)}
                </Stack>
                <Button size="small" sx={{ mt: 2 }} onClick={() => navigate("/learning")}>Study with the learning assistant →</Button>
              </Section>
            )}
          </>
        )}

        {!a && legacy && (
          <Box sx={{ display: "grid", gridTemplateColumns: { xs: "minmax(0, 1fr)", md: "repeat(2, minmax(0, 1fr))" }, gap: 2 }}>
            <Section title="Strengths"><BulletList items={splitLines(legacy.strengths)} empty="–" /></Section>
            <Section title="Weaknesses"><BulletList items={splitLines(legacy.weaknesses)} empty="–" /></Section>
          </Box>
        )}

        <Section title="Question-by-question evidence" subtitle="What the candidate actually answered, with the score and feedback for each.">
          {report.questions.map((q) => {
            const note = a?.evidence.find((e) => e.questionNumber === q.questionNumber)?.observation;
            return (
              <Accordion key={q.questionNumber} disableGutters variant="outlined" sx={{ "&:before": { display: "none" } }}>
                <AccordionSummary>
                  <Stack direction="row" spacing={1.5} sx={{ alignItems: "center", width: "100%", pr: 1 }}>
                    <Chip size="small" label={q.score === null ? "N/A" : q.score} color={scoreChipColor(q.score)} />
                    <Typography sx={{ fontWeight: 600 }}>Q{q.questionNumber}. {q.question}</Typography>
                  </Stack>
                </AccordionSummary>
                <AccordionDetails>
                  <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 700 }}>{q.skill ?? "General"}{q.difficulty ? ` · ${q.difficulty}` : ""}</Typography>
                  <Typography className="answer-text" variant="body2" sx={{ my: 1 }}>{q.answer}</Typography>
                  {q.feedback && <Alert severity="info" sx={{ mb: note ? 1 : 0 }}>{q.feedback}</Alert>}
                  {note && <Alert severity="success" icon={false}>Evaluator note: {note}</Alert>}
                </AccordionDetails>
              </Accordion>
            );
          })}
        </Section>

        <Alert severity="warning" variant="outlined">{report.disclaimer}</Alert>
      </Stack>
    </AppShell>
  );
};

export default InterviewResultPage;
