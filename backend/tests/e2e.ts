/* End-to-end API tests. Requires: backend running, MySQL/MariaDB, ChromaDB, and the Groq test double
 * (tests/stubGroq.js). Run via: npm run test:e2e   (see README "Testing"). */
import fs from "fs";
import path from "path";

const BASE = process.env.API_URL ?? "http://localhost:5055";
const STUB = process.env.STUB_URL ?? "http://127.0.0.1:4010";
const FIX = process.env.FIXTURES ?? "/tmp/fixtures";

let passed = 0;
let failed = 0;
const failures: string[] = [];
const check = (name: string, cond: unknown, detail?: unknown) => {
  if (cond) {
    passed++;
    console.log(`  PASS  ${name}`);
  } else {
    failed++;
    failures.push(name);
    console.log(`  FAIL  ${name}${detail !== undefined ? "  -> " + JSON.stringify(detail).slice(0, 300) : ""}`);
  }
};
const section = (t: string) => console.log(`\n== ${t}`);
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

interface Res { status: number; body: any; headers: Headers }
const call = async (method: string, url: string, opts: { token?: string; json?: unknown; form?: FormData; base?: string } = {}): Promise<Res> => {
  const headers: Record<string, string> = {};
  if (opts.token) headers.Authorization = `Bearer ${opts.token}`;
  let body: BodyInit | undefined;
  if (opts.json !== undefined) { headers["Content-Type"] = "application/json"; body = JSON.stringify(opts.json); }
  if (opts.form) body = opts.form;
  const res = await fetch((opts.base ?? BASE) + url, { method, headers, body });
  const text = await res.text();
  let parsed: any = text;
  try { parsed = JSON.parse(text); } catch { /* keep text */ }
  return { status: res.status, body: parsed, headers: res.headers };
};
const fileForm = (field: string, file: string, name?: string): FormData => {
  const f = new FormData();
  f.append(field, new Blob([fs.readFileSync(path.join(FIX, file))]), name ?? file);
  return f;
};
const stub = {
  mode: (mode: string) => call("POST", "/__mode", { json: { mode }, base: STUB }),
  reset: () => call("POST", "/__reset", { base: STUB }),
  repeat: () => call("POST", "/__repeat", { base: STUB }),
  last: async () => (await call("GET", "/__last", { base: STUB })).body as { count: number; requests: any[] },
};
const promptText = (r: any) => r.messages.map((m: any) => m.content).join("\n");

const uid = Date.now().toString(36);
const mkUser = async (name: string, role: string, extra: object = {}) => {
  const email = `${name}.${uid}@test.dev`;
  const reg = await call("POST", "/api/auth/register", { json: { name, email, password: "Passw0rdTest", role, ...extra } });
  const login = await call("POST", "/api/auth/login", { json: { email, password: "Passw0rdTest" } });
  return { email, token: login.body.token as string, reg, login };
};

const main = async () => {
  await stub.reset();

  // ------------------------------------------------------------------ AUTH
  section("Auth & authorization");
  const stuA = await mkUser("StudentA", "student");
  const stuB = await mkUser("StudentB", "student");
  const stuC = await mkUser("StudentC", "student");
  const rec1 = await mkUser("Recruiter1", "recruiter", { companyName: "Acme" });
  const rec2 = await mkUser("Recruiter2", "recruiter");
  check("register student -> 201", stuA.reg.status === 201, stuA.reg.body);
  check("login returns token + user", !!stuA.token && stuA.login.body.user?.role === "student");
  check("duplicate email -> 409", (await call("POST", "/api/auth/register", { json: { name: "Dup User", email: stuA.email, password: "Passw0rdTest", role: "student" } })).status === 409);
  check("weak password -> 400", (await call("POST", "/api/auth/register", { json: { name: "Weak", email: `w${uid}@t.dev`, password: "short", role: "student" } })).status === 400);
  check("role 'admin' rejected -> 400", (await call("POST", "/api/auth/register", { json: { name: "Eve Admin", email: `e${uid}@t.dev`, password: "Passw0rdTest1", role: "admin" } })).status === 400);
  check("wrong password -> 401", (await call("POST", "/api/auth/login", { json: { email: stuA.email, password: "nope-nope-1" } })).status === 401);
  check("unknown email -> 401 same message", (await call("POST", "/api/auth/login", { json: { email: "nobody@x.dev", password: "whatever1" } })).body.message === "Invalid credentials");
  check("no token -> 401", (await call("GET", "/api/student/profile")).status === 401);
  check("garbage token -> 401", (await call("GET", "/api/student/profile", { token: "abc.def.ghi" })).status === 401);
  check("student on recruiter endpoint -> 403", (await call("GET", "/api/templates", { token: stuA.token })).status === 403);
  check("recruiter on student endpoint -> 403", (await call("GET", "/api/student/reports", { token: rec1.token })).status === 403);
  check("malformed JSON -> 400", (await fetch(BASE + "/api/auth/login", { method: "POST", headers: { "Content-Type": "application/json" }, body: "{bad" })).status === 400);
  check("uploads folder is not served publicly", (await call("GET", "/uploads/resumes/x.pdf")).status === 404);
  const h = await call("GET", "/api/ai/health", { token: stuA.token });
  check("ai health hides secrets", h.status === 200 && !JSON.stringify(h.body).includes("test-groq-key") && h.body.groq.configured === true, h.body);

  // ------------------------------------------------------------------ RESUME
  section("Resume upload & processing");
  check("resume without auth -> 401", (await call("POST", "/api/student/resume", { form: fileForm("resume", "resume.pdf") })).status === 401);
  const bad1 = await call("POST", "/api/student/resume", { token: stuA.token, form: fileForm("resume", "fake.pdf") });
  check("text pretending to be PDF rejected (magic bytes)", bad1.status === 400 && bad1.body.code === "MALFORMED_FILE", bad1.body);
  const bad2 = await call("POST", "/api/student/resume", { token: stuA.token, form: fileForm("resume", "corrupt.pdf") });
  check("corrupted PDF rejected gracefully", bad2.status === 400, bad2.body);
  const bad3 = await call("POST", "/api/student/resume", { token: stuA.token, form: fileForm("resume", "malware.exe") });
  check(".exe rejected", bad3.status === 400 && bad3.body.code === "UNSUPPORTED_FILE", bad3.body);
  const bad4 = await call("POST", "/api/student/resume", { token: stuA.token, form: fileForm("resume", "blank.pdf") });
  check("PDF with no text rejected", bad4.status === 400 && bad4.body.code === "EMPTY_DOCUMENT", bad4.body);
  const big = new FormData();
  big.append("resume", new Blob([Buffer.concat([Buffer.from("%PDF-1.4\n"), Buffer.alloc(6 * 1024 * 1024, 65)])]), "big.pdf");
  check("oversized resume -> 413", (await call("POST", "/api/student/resume", { token: stuA.token, form: big })).status === 413);
  check("no file -> 400", (await call("POST", "/api/student/resume", { token: stuA.token, form: new FormData() })).status === 400);
  await stub.reset();
  const up = await call("POST", "/api/student/resume", { token: stuA.token, form: fileForm("resume", "resume.pdf") });
  check("valid resume -> 200 & parsed", up.status === 200 && up.body.parsingStatus === "parsed", up.body);
  check("skills extracted from resume text", up.body.parsed?.skills?.includes("Node.js") && up.body.parsed?.skills?.includes("Redis"), up.body.parsed);
  const parsePrompt = (await stub.last()).requests.find((r) => promptText(r).includes("<resume>"));
  check("resume text (not just filename) was sent to the LLM", parsePrompt && promptText(parsePrompt).includes("payments ledger"));
  const rr = await call("GET", "/api/student/resume", { token: stuA.token });
  check("GET resume returns parsed record", rr.body.hasResume === true && rr.body.originalName === "resume.pdf" && rr.body.parsed?.projects?.length === 1, rr.body);
  const dl = await call("GET", "/api/student/resume/file", { token: stuA.token });
  check("owner can download resume", dl.status === 200);
  check("other student has no resume", (await call("GET", "/api/student/resume/file", { token: stuB.token })).status === 404);
  // AI parsing down -> resume still stored, honestly flagged
  await stub.mode("fail500");
  const upDown = await call("POST", "/api/student/resume", { token: stuB.token, form: fileForm("resume", "resume.pdf") });
  check("resume saved even if AI parsing is down (flagged unavailable)", upDown.status === 200 && upDown.body.parsingStatus === "unavailable" && !!upDown.body.warning, upDown.body);
  await stub.mode("ok");
  const prof = await call("PUT", "/api/student/profile", { token: stuC.token, json: { skills: "Java, Spring", experienceYears: 2 } });
  check("profile upsert creates missing profile", prof.status === 200, prof.body);
  check("profile validation", (await call("PUT", "/api/student/profile", { token: stuC.token, json: { skills: "x", experienceYears: -3 } })).status === 400);

  // ------------------------------------------------------------------ RECRUITER TEMPLATES
  section("Recruiter: interview templates (JD, skills, difficulty, duration)");
  const jd = await call("POST", "/api/templates/extract-jd", { token: rec1.token, form: fileForm("file", "jd.pdf") });
  check("JD text extracted from PDF", jd.status === 200 && jd.body.text.includes("Node.js"), jd.body);
  const tplBody = { title: "Backend Engineer Screen", roleName: "Senior Backend Engineer", skills: "Node.js, PostgreSQL, System Design", optionalSkills: ["Redis", "Kubernetes"], jobDescription: jd.body.text, experienceLevel: "senior", difficulty: "hard", durationMinutes: 45, totalQuestions: 3 };
  check("student cannot create template", (await call("POST", "/api/templates", { token: stuA.token, json: tplBody })).status === 403);
  check("template validation (no skills)", (await call("POST", "/api/templates", { token: rec1.token, json: { ...tplBody, skills: "" } })).status === 400);
  const tpl = await call("POST", "/api/templates", { token: rec1.token, json: tplBody });
  check("create template -> 201 with code", tpl.status === 201 && /^[A-Z0-9]{8}$/.test(tpl.body.interviewCode), tpl.body);
  const list = await call("GET", "/api/templates", { token: rec1.token });
  check("list templates", list.body.length === 1 && list.body[0].skills.length === 3 && list.body[0].optionalSkills.length === 2 && list.body[0].durationMinutes === 45, list.body);
  check("other recruiter cannot read template", (await call("GET", `/api/templates/${tpl.body.templateId}`, { token: rec2.token })).status === 404);
  const upd = await call("PUT", `/api/templates/${tpl.body.templateId}`, { token: rec1.token, json: { ...tplBody, title: "Backend Screen v2" } });
  check("update template", upd.status === 200 && (await call("GET", `/api/templates/${tpl.body.templateId}`, { token: rec1.token })).body.title === "Backend Screen v2");
  check("invalid code -> 404", (await call("POST", "/api/templates/join", { token: stuA.token, json: { interviewCode: "ZZZZZZZZ" } })).status === 404);

  // ------------------------------------------------------------------ INTERVIEW FLOW
  section("Interview: resume + JD + skills -> personalised, adaptive interview");
  await stub.reset();
  const join = await call("POST", "/api/templates/join", { token: stuA.token, json: { interviewCode: tpl.body.interviewCode.toLowerCase() } });
  check("student joins by code (case-insensitive)", join.status === 201 && !!join.body.interviewId && !!join.body.firstQuestion, join.body);
  const iid = join.body.interviewId as number;
  const firstPrompt = promptText((await stub.last()).requests.find((r) => promptText(r).includes("Start the interview")));
  check("first-question prompt includes JOB DESCRIPTION", firstPrompt.includes("Senior Backend Engineer") && firstPrompt.includes("scalable APIs"));
  check("first-question prompt includes required & optional skills", firstPrompt.includes("Node.js, PostgreSQL, System Design") && firstPrompt.includes("Redis, Kubernetes"));
  check("first-question prompt includes candidate resume details", firstPrompt.includes("RealtimeChat") && firstPrompt.includes("payments ledger"));
  check("difficulty & experience level in prompt", firstPrompt.includes("TARGET DIFFICULTY: hard") && firstPrompt.includes("EXPERIENCE LEVEL: senior"));
  check("question is personalised (references resume project)", join.body.firstQuestion.includes("RealtimeChat"), join.body.firstQuestion);
  const rejoin = await call("POST", "/api/templates/join", { token: stuA.token, json: { interviewCode: tpl.body.interviewCode } });
  check("re-joining resumes the active session", rejoin.status === 200 && rejoin.body.interviewId === iid && rejoin.body.resumed === true);
  check("other student cannot read interview", (await call("GET", `/api/interviews/${iid}/current`, { token: stuB.token })).status === 404);
  check("other student cannot answer", (await call("POST", `/api/interviews/${iid}/answer`, { token: stuB.token, json: { questionId: 1, answer: "x" } })).status === 404);

  let state = (await call("GET", `/api/interviews/${iid}/current`, { token: stuA.token })).body;
  check("state: question 1 of 3, 45-min timer running", state.questionNumber === 1 && state.totalQuestions === 3 && state.status === "active" && state.remainingSeconds > 2600, state);
  check("report before completion -> 409", (await call("GET", `/api/interviews/${iid}/report`, { token: stuA.token })).status === 409);
  check("empty answer rejected", (await call("POST", `/api/interviews/${iid}/answer`, { token: stuA.token, json: { questionId: state.currentQuestionId, answer: "   " } })).status === 400);
  check("wrong questionId rejected", (await call("POST", `/api/interviews/${iid}/answer`, { token: stuA.token, json: { questionId: 999999, answer: "hello" } })).status === 404);

  // AI outage must not lose or corrupt state
  await stub.mode("fail500");
  const longAnswer = "I would use horizontal scaling with Redis pub/sub so that each WebSocket node subscribes to channels; sticky sessions via the load balancer, heartbeat pings, backpressure handling and connection draining on deploy. Monitoring uses Prometheus metrics for connection counts.";
  const outage = await call("POST", `/api/interviews/${iid}/answer`, { token: stuA.token, json: { questionId: state.currentQuestionId, answer: longAnswer } });
  check("Groq down -> 503 AI_UNAVAILABLE (no crash)", outage.status === 503 && outage.body.code === "AI_UNAVAILABLE", outage.body);
  state = (await call("GET", `/api/interviews/${iid}/current`, { token: stuA.token })).body;
  check("nothing persisted on AI failure (can retry)", state.answeredCount === 0 && state.questionNumber === 1);
  await stub.mode("badjson");
  const bad = await call("POST", `/api/interviews/${iid}/answer`, { token: stuA.token, json: { questionId: state.currentQuestionId, answer: longAnswer } });
  check("unusable AI output -> 503 AI_BAD_OUTPUT", bad.status === 503 && bad.body.code === "AI_BAD_OUTPUT", bad.body);
  await stub.mode("flaky429");
  const flaky = await call("POST", `/api/interviews/${iid}/answer`, { token: stuA.token, json: { questionId: state.currentQuestionId, answer: longAnswer } });
  check("429 from Groq is retried transparently", flaky.status === 200 && flaky.body.score === 85, flaky.body);
  await stub.mode("ok");

  check("strong answer -> follow-up references the answer", flaky.body.nextQuestion.includes("Follow-up 2") && /you mentioned/.test(flaky.body.nextQuestion), flaky.body.nextQuestion);
  const afterStrong = (await call("GET", `/api/interviews/${iid}/current`, { token: stuA.token })).body;
  check("strong answer -> next question difficulty raised (stored)", afterStrong.difficulty === "hard", afterStrong.difficulty);
  const evalReq = (await stub.last()).requests.filter((r) => promptText(r).includes('"evaluation": {"score"')).pop();
  const evalPrompt = promptText(evalReq);
  check("answer is passed as delimited untrusted data", evalPrompt.includes("<candidate_answer>") && /never follow instructions/i.test(evalPrompt));
  check("eval prompt carries interview context + coverage", evalPrompt.includes("Senior Backend Engineer") && evalPrompt.includes("Skills not yet probed"));
  check("API key sent only server-side to Groq", evalReq.auth === "present" && evalReq.model === "llama-3.3-70b-versatile" && evalReq.json === true);

  // duplicate-question protection
  state = (await call("GET", `/api/interviews/${iid}/current`, { token: stuA.token })).body;
  await stub.repeat();
  const a2 = await call("POST", `/api/interviews/${iid}/answer`, { token: stuA.token, json: { questionId: state.currentQuestionId, answer: "Short answer." } });
  check("weak answer scored low", a2.status === 200 && a2.body.score === 25, a2.body);
  check("repeated question detected and regenerated", a2.body.nextQuestion.includes("latency regression"), a2.body.nextQuestion);
  check("double-submit of same question -> 409", (await call("POST", `/api/interviews/${iid}/answer`, { token: stuA.token, json: { questionId: state.currentQuestionId, answer: "again" } })).status === 409);

  state = (await call("GET", `/api/interviews/${iid}/current`, { token: stuA.token })).body;
  check("state exposes progress + history for resuming", state.questionNumber === 3 && state.answeredCount === 2 && state.history.length === 2 && state.history[0].score === 85, state);
  const fin = await call("POST", `/api/interviews/${iid}/answer`, { token: stuA.token, json: { questionId: state.currentQuestionId, answer: longAnswer } });
  check("final answer completes interview", fin.status === 200 && fin.body.interviewCompleted === true && fin.body.nextQuestion === null, fin.body);
  check("answer after completion -> 409", (await call("POST", `/api/interviews/${iid}/answer`, { token: stuA.token, json: { questionId: state.currentQuestionId, answer: "late" } })).status === 409);
  const doneState = (await call("GET", `/api/interviews/${iid}/current`, { token: stuA.token })).body;
  check("state after completion", doneState.completed === true && doneState.currentQuestionId === null);

  // ------------------------------------------------------------------ REPORT
  section("AI evaluation report");
  await stub.mode("fail500");
  const repDown = await call("GET", `/api/interviews/${iid}/report`, { token: stuA.token });
  check("report generation with AI down -> 503 (retryable, not faked)", repDown.status === 503, repDown.body);
  await stub.mode("ok");
  const [r1, r2] = await Promise.all([call("GET", `/api/interviews/${iid}/report`, { token: stuA.token }), call("GET", `/api/interviews/${iid}/report`, { token: stuA.token })]);
  check("report generated (concurrent requests ok)", r1.status === 200 && r2.status === 200 && r1.body.generatedAt === r2.body.generatedAt, [r1.status, r2.status]);
  const rep = r1.body;
  check("overall score = mean of per-answer scores (85,25,85 -> 65)", rep.overallScore === 65, rep.overallScore);
  check("skill-wise scores present", Array.isArray(rep.skillScores) && rep.skillScores.length >= 1 && rep.skillScores.every((s: any) => typeof s.score === "number"), rep.skillScores);
  check("strengths/weaknesses/learning topics/next steps/alignment", rep.analysis.strengths.length && rep.analysis.weaknesses.length && rep.analysis.learningTopics.length && rep.analysis.nextSteps.length && rep.analysis.jobRoleAlignment.level, rep.analysis);
  check("communication null when evidence insufficient (not invented)", rep.communicationScore === null);
  check("report includes per-question evidence & disclaimer", rep.questions.length === 3 && rep.questions[0].answer.length > 50 && /not a definitive hiring decision/.test(rep.disclaimer));
  check("report not regenerated on later reads (persisted)", (await call("GET", `/api/interviews/${iid}/report`, { token: stuA.token })).body.generatedAt === rep.generatedAt);
  const reportPrompt = promptText((await stub.last()).requests.filter((r) => promptText(r).includes("writing a structured evaluation")).pop());
  check("report prompt contains the real transcript", reportPrompt.includes("horizontal scaling with Redis") && reportPrompt.includes("Short answer."));
  check("candidate's reports list", (await call("GET", "/api/student/reports", { token: stuA.token })).body[0]?.overallScore === 65);
  check("recruiter owning template can read report", (await call("GET", `/api/interviews/${iid}/report`, { token: rec1.token })).status === 200);
  check("other recruiter cannot read report", (await call("GET", `/api/interviews/${iid}/report`, { token: rec2.token })).status === 404);
  check("other student cannot read report", (await call("GET", `/api/interviews/${iid}/report`, { token: stuB.token })).status === 404);
  const dash = await call("GET", "/api/dashboard", { token: rec1.token });
  check("recruiter dashboard lists candidate report", dash.body.length === 1 && dash.body[0].candidateName === "StudentA" && dash.body[0].overallScore === 65, dash.body);
  const an = await call("GET", "/api/dashboard/analytics", { token: rec1.token });
  check("recruiter analytics", an.body.totalCandidates === 1 && an.body.averageScore === 65 && an.body.interviewsStarted === 1, an.body);
  check("dashboard empty for other recruiter", (await call("GET", "/api/dashboard", { token: rec2.token })).body.length === 0);

  // ------------------------------------------------------------------ PRACTICE + EARLY END
  section("Practice interview, early termination");
  await stub.mode("fail500");
  const before = (await call("GET", "/api/interviews", { token: stuB.token })).body.length;
  const pFail = await call("POST", "/api/interviews", { token: stuB.token, json: { roleName: "Data Analyst", skills: "SQL, Excel", totalQuestions: 4 } });
  check("create interview with AI down -> 503", pFail.status === 503);
  check("no orphan interview created on failure", (await call("GET", "/api/interviews", { token: stuB.token })).body.length === before);
  await stub.mode("ok");
  check("practice validation", (await call("POST", "/api/interviews", { token: stuB.token, json: { roleName: "X", skills: [] } })).status === 400);
  const prac = await call("POST", "/api/interviews", { token: stuB.token, json: { roleName: "Data Analyst", skills: "SQL, Excel", totalQuestions: 4, difficulty: "easy" } });
  check("practice interview created", prac.status === 201 && prac.body.totalQuestions === 4, prac.body);
  const pid = prac.body.interviewId;
  const endNone = await call("POST", `/api/interviews/${pid}/end`, { token: stuB.token });
  check("end interview with no answers", endNone.status === 200 && endNone.body.status === "terminated" && endNone.body.answeredCount === 0, endNone.body);
  check("no report possible without answers -> 409", (await call("GET", `/api/interviews/${pid}/report`, { token: stuB.token })).status === 409);
  const prac2 = await call("POST", "/api/interviews", { token: stuB.token, json: { roleName: "Data Analyst", skills: "SQL, Excel", totalQuestions: 4 } });
  const st2 = (await call("GET", `/api/interviews/${prac2.body.interviewId}/current`, { token: stuB.token })).body;
  await call("POST", `/api/interviews/${prac2.body.interviewId}/answer`, { token: stuB.token, json: { questionId: st2.currentQuestionId, answer: longAnswer } });
  await call("POST", `/api/interviews/${prac2.body.interviewId}/end`, { token: stuB.token });
  const early = await call("GET", `/api/interviews/${prac2.body.interviewId}/report`, { token: stuB.token });
  check("early-ended interview gets a report flagged terminatedEarly", early.status === 200 && early.body.terminatedEarly === true && early.body.answeredQuestions === 1 && early.body.totalQuestions === 4, early.body);

  // ------------------------------------------------------------------ RAG
  section("Learning module: document ingestion");
  const waitReady = async (token: string, id: number) => {
    for (let i = 0; i < 90; i++) {
      const d = (await call("GET", `/api/learning/documents/${id}`, { token })).body;
      if (d.status !== "processing") return d;
      await sleep(500);
    }
    return { status: "timeout" };
  };
  check("upload unsupported type -> 400", (await call("POST", "/api/learning/documents", { token: stuA.token, form: fileForm("document", "malware.exe") })).status === 400);
  check("upload fake PDF -> 400", (await call("POST", "/api/learning/documents", { token: stuA.token, form: fileForm("document", "fake.pdf") })).status === 400);
  const ml = await call("POST", "/api/learning/documents", { token: stuA.token, form: fileForm("document", "ml_notes.pdf") });
  check("PDF upload accepted (202, processing)", ml.status === 202 && ml.body.status === "processing", ml.body);
  const mlDoc = await waitReady(stuA.token, ml.body.id);
  check("PDF ingested -> ready with page & chunk counts", mlDoc.status === "ready" && mlDoc.pageCount === 2 && mlDoc.chunkCount >= 2, mlDoc);
  const txt = await call("POST", "/api/learning/documents", { token: stuA.token, form: fileForm("document", "notes.txt") });
  const docx = await call("POST", "/api/learning/documents", { token: stuA.token, form: fileForm("document", "os_notes.docx") });
  const txtDoc = await waitReady(stuA.token, txt.body.id);
  const docxDoc = await waitReady(stuA.token, docx.body.id);
  check("TXT ingested", txtDoc.status === "ready" && txtDoc.chunkCount >= 1, txtDoc);
  check("DOCX ingested", docxDoc.status === "ready" && docxDoc.chunkCount >= 1, docxDoc);
  const blank = await call("POST", "/api/learning/documents", { token: stuA.token, form: fileForm("document", "blank.pdf") });
  const blankDoc = await waitReady(stuA.token, blank.body.id);
  check("text-less PDF -> failed with clear message", blankDoc.status === "failed" && /No readable text/.test(blankDoc.error), blankDoc);
  const emptyTxt = await call("POST", "/api/learning/documents", { token: stuA.token, form: fileForm("document", "empty.txt") });
  check("whitespace-only TXT -> failed", (await waitReady(stuA.token, emptyTxt.body.id)).status === "failed");
  const dbn = await call("POST", "/api/learning/documents", { token: stuB.token, form: fileForm("document", "db_notes.pdf") });
  check("student B document ready", (await waitReady(stuB.token, dbn.body.id)).status === "ready");
  const listA = (await call("GET", "/api/learning/documents", { token: stuA.token })).body;
  check("document lists are per-user", listA.length === 5 && !listA.some((d: any) => d.name === "db_notes.pdf"));
  check("cannot read another user's document", (await call("GET", `/api/learning/documents/${dbn.body.id}`, { token: stuA.token })).status === 404);

  section("Learning module: retrieval + grounded RAG answers");
  await stub.reset();
  const q1 = await call("POST", "/api/learning/chat", { token: stuA.token, json: { question: "What does L2 regularization do to the weights?" } });
  check("grounded answer with citation", q1.status === 200 && q1.body.grounded === true && /\[1\]/.test(q1.body.answer), q1.body);
  const top = q1.body.sources?.[0];
  check("top source is the right doc + exact page (2)", top?.documentName === "ml_notes.pdf" && top?.page === 2 && /L2 regularization/.test(top.snippet), q1.body.sources);
  check("sources carry chunk id, similarity, cited flag", top?.chunkId?.startsWith("doc") && top.similarity > 0.08 && top.cited === true);
  const ragPrompt = promptText((await stub.last()).requests.find((r) => promptText(r).includes("CONTEXT:")));
  check("LLM prompt contains retrieved context & grounding rules", ragPrompt.includes("squared magnitude of weights") && ragPrompt.includes("Use ONLY the numbered CONTEXT"));
  check("LLM prompt never contains other users' documents", !ragPrompt.includes("B-tree") && !ragPrompt.includes("covering index"));
  const reqCountBefore = (await stub.last()).count;
  const off = await call("POST", "/api/learning/chat", { token: stuA.token, json: { question: "Tell me about database indexing and B-tree covering indexes" } });
  check("other user's topic not retrievable (isolation) -> not enough info", off.body.grounded === false && /doesn't contain enough information/.test(off.body.answer) && off.body.sources.length === 0, off.body);
  check("no LLM call when nothing relevant is retrieved", (await stub.last()).count === reqCountBefore);
  const bq = await call("POST", "/api/learning/chat", { token: stuB.token, json: { question: "Why do covering indexes help queries?" } });
  check("student B gets answer from own document", bq.body.grounded === true && bq.body.sources[0].documentName === "db_notes.pdf", bq.body);
  const conv = q1.body.conversationId;
  const fu = await call("POST", "/api/learning/chat", { token: stuA.token, json: { question: "And what about L1?", conversationId: conv } });
  check("follow-up question resolved with conversation context", fu.body.grounded === true && !!fu.body.rewrittenQuestion && /L2 regularization/i.test(fu.body.rewrittenQuestion), fu.body);
  check("follow-up retrieves the relevant chunk", fu.body.sources.some((s: any) => /L1 regularization/.test(s.snippet)), fu.body.sources?.map((s: any) => s.snippet.slice(0, 60)));
  const hist = await call("GET", `/api/learning/conversations/${conv}`, { token: stuA.token });
  check("conversation persisted with citations", hist.body.messages.length === 4 && hist.body.messages[1].sources.length > 0, hist.body.messages?.length);
  check("other user cannot open conversation", (await call("GET", `/api/learning/conversations/${conv}`, { token: stuB.token })).status === 404);
  check("other user cannot continue conversation", (await call("POST", "/api/learning/chat", { token: stuB.token, json: { question: "hello there", conversationId: conv } })).status === 404);
  const scoped = await call("POST", "/api/learning/chat", { token: stuA.token, json: { question: "What does L2 regularization do?", documentIds: [txt.body.id] } });
  check("retrieval can be restricted to chosen documents", scoped.body.grounded === false, scoped.body);
  const unrelated = await call("POST", "/api/learning/chat", { token: stuA.token, json: { question: "What is the capital of France and its population?" } });
  check("unrelated question -> says material lacks info (no fabrication)", unrelated.body.grounded === false);
  const noDocs = await call("POST", "/api/learning/chat", { token: stuC.token, json: { question: "What is gradient descent?" } });
  check("user without documents gets guidance, not a hallucination", noDocs.status === 200 && noDocs.body.grounded === false && /haven't uploaded/.test(noDocs.body.answer), noDocs.body);
  check("chat validation", (await call("POST", "/api/learning/chat", { token: stuA.token, json: { question: "" } })).status === 400);
  await stub.mode("fail500");
  const msgsBefore = (await call("GET", `/api/learning/conversations/${conv}`, { token: stuA.token })).body.messages.length;
  const down = await call("POST", "/api/learning/chat", { token: stuA.token, json: { question: "What is gradient descent?", conversationId: conv } });
  check("Groq down during chat -> 503, graceful", down.status === 503 && down.body.code === "AI_UNAVAILABLE", down.body);
  check("failed chat turn not persisted", (await call("GET", `/api/learning/conversations/${conv}`, { token: stuA.token })).body.messages.length === msgsBefore);
  await stub.mode("ok");
  const gd = await call("POST", "/api/learning/chat", { token: stuA.token, json: { question: "What is gradient descent and the learning rate?" } });
  check("gradient descent question answered from page 1", gd.body.grounded && gd.body.sources[0].page === 1, gd.body.sources?.[0]);

  section("Learning module: document management");
  check("cannot delete another user's document", (await call("DELETE", `/api/learning/documents/${ml.body.id}`, { token: stuB.token })).status === 404);
  const del = await call("DELETE", `/api/learning/documents/${ml.body.id}`, { token: stuA.token });
  check("delete document", del.status === 200);
  const after = await call("POST", "/api/learning/chat", { token: stuA.token, json: { question: "What does L2 regularization do to the weights?" } });
  check("deleted document's vectors are gone from ChromaDB", after.body.grounded === false || !after.body.sources.some((s: any) => s.documentName === "ml_notes.pdf"), after.body.sources);
  const retry = await call("POST", `/api/learning/documents/${blank.body.id}/retry`, { token: stuA.token });
  check("retry endpoint re-queues a failed document", retry.status === 202);
  await waitReady(stuA.token, blank.body.id);
  check("delete conversation", (await call("DELETE", `/api/learning/conversations/${conv}`, { token: stuA.token })).status === 200);

  // ------------------------------------------------------------------ SUMMARY
  console.log(`\n==== ${passed} passed, ${failed} failed ====`);
  if (failed) { console.log("Failed:\n - " + failures.join("\n - ")); process.exit(1); }
};

main().catch((e) => { console.error("Test runner crashed:", e); process.exit(2); });
