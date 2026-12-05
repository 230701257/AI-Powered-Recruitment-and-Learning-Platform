/**
 * LOCAL TEST DOUBLE for the Groq chat-completions API (OpenAI-compatible).
 * Used ONLY by the automated tests so the integration plumbing can be exercised without network
 * access to api.groq.com. It is not part of the application and is never loaded in production.
 * Point the backend at it with GROQ_BASE_URL=http://127.0.0.1:4010/v1.
 *
 * Control endpoints:  POST /__mode {mode}   GET /__last   POST /__reset
 * Modes: ok | flaky429 | fail500 | badjson | auth401
 */
const http = require("http");

let mode = "ok";
let flakyUsed = false;
let requests = [];
let repeatOnce = false;

const send = (res, status, body, headers = {}) => {
  res.writeHead(status, { "Content-Type": "application/json", ...headers });
  res.end(JSON.stringify(body));
};

const completion = (content) => ({ choices: [{ index: 0, message: { role: "assistant", content } }] });

const field = (text, label) => {
  const m = text.match(new RegExp(`${label}:\\s*(.+)`));
  return m ? m[1].trim() : "";
};

const TECH = ["Node.js", "TypeScript", "PostgreSQL", "Redis", "Docker", "Kubernetes", "AWS", "Python", "React"];

const respond = (body) => {
  const msgs = body.messages || [];
  const system = (msgs.find((m) => m.role === "system") || {}).content || "";
  const lastUser = [...msgs].reverse().find((m) => m.role === "user");
  const user = lastUser ? lastUser.content : "";
  const all = msgs.map((m) => m.content).join("\n");

  if (system.includes("extract structured data from resumes")) {
    const found = TECH.filter((t) => user.includes(t));
    return JSON.stringify({
      summary: "Backend engineer (stub parse).",
      skills: found, technologies: found, yearsOfExperience: 4,
      experience: [{ title: "Senior Engineer", company: "Acme Payments", duration: "2021-Present", highlights: ["payments ledger"] }],
      education: [{ degree: "B.Tech CS", institution: "NIT Trichy", year: "2020" }],
      projects: user.includes("RealtimeChat") ? [{ name: "RealtimeChat", description: "WebSocket chat", technologies: ["Node.js", "Redis"] }] : [],
    });
  }

  if (system.includes("writing a structured evaluation")) {
    const qn = (user.match(/^Q\d+/gm) || []).length;
    return JSON.stringify({
      summary: `Candidate answered ${qn} question(s). (stub report)`,
      answerQuality: "Answers varied in depth.", technicalAssessment: "Solid fundamentals shown in longer answers.",
      problemSolving: { score: 70, notes: "Structured approach where answers were detailed." },
      communication: { score: null, notes: "Insufficient evidence." },
      skillAssessments: [{ skill: "Node.js", comment: "Reasonable grasp.", evidence: "Q1" }],
      strengths: ["Clear explanation of core concepts"], weaknesses: ["Short answers on advanced topics"],
      improvementAreas: ["System design depth"], learningTopics: ["Distributed caching"], nextSteps: ["Practice system design questions"],
      jobRoleAlignment: { level: "moderate", reasoning: "Matches several required skills." },
      evidence: [{ questionNumber: 1, observation: "Gave a concrete example." }],
    });
  }

  if (user.includes("Start the interview")) {
    const role = field(user, "ROLE");
    const skills = field(user, "REQUIRED SKILLS").split(",")[0].trim() || "General";
    const hasResume = user.includes("RealtimeChat");
    const jd = user.includes("JOB DESCRIPTION");
    return JSON.stringify({
      question: `For the ${role} role${hasResume ? ", you built RealtimeChat - how did you scale WebSockets" : ", how do you design"} using ${skills}${jd ? " given our scalability goals" : ""}?`,
      skill: skills, difficulty: "medium",
    });
  }

  if (user.includes("too similar to an earlier one")) {
    return JSON.stringify({ question: "Describe how you would monitor and debug a latency regression in production.", skill: "Observability", difficulty: "medium" });
  }

  if (user.includes('"evaluation": {"score"')) {
    const n = Number((user.match(/CURRENT QUESTION \(#(\d+)/) || [])[1] || 1);
    const answer = ((user.match(/<candidate_answer>\n([\s\S]*?)\n<\/candidate_answer>/) || [])[1] || "").trim();
    const score = answer.length > 200 ? 85 : answer.length > 60 ? 65 : 25;
    const final = user.includes("This was the final question");
    const keyword = (answer.match(/[A-Z][a-zA-Z]{5,}/) || ["your approach"])[0];
    let nextQ = `Follow-up ${n + 1}: you mentioned ${keyword}; what trade-offs did you consider?`;
    if (repeatOnce) { // deliberately repeat the earlier question text to test duplicate detection
      repeatOnce = false;
      const prev = (user.match(/CURRENT QUESTION \(#\d+[^)]*\): (.+)/) || [])[1];
      nextQ = prev || nextQ;
    }
    const uncovered = (user.match(/Skills not yet probed \(prefer these\): ([^\n.]+)/) || [])[1] || "General";
    return JSON.stringify({
      evaluation: { score, feedback: `Stub feedback for answer of ${answer.length} chars.`, skill: "General", strengths: score > 60 ? ["Detailed"] : [], gaps: score <= 60 ? ["Too brief"] : [] },
      next: final ? null : { question: nextQ, skill: uncovered.split(",")[0].trim() || "General", difficulty: score > 80 ? "hard" : "medium" },
    });
  }

  if (system.includes("standalone search query")) {
    const latest = (user.match(/Latest message: (.+)/) || [])[1] || "";
    const prevUser = (user.match(/Student: (.+)/g) || []).pop() || "";
    // behave like a competent rewriter: only resolve genuine follow-ups (short / referential messages);
    // a self-contained question on a new topic is returned unchanged
    const followUp = latest.split(/\s+/).length <= 6 || /^(and|but|what about|how about|why|so)\b/i.test(latest) || /\b(it|that|this|those|them)\b/i.test(latest);
    return followUp ? `${latest} ${prevUser.replace("Student: ", "")}`.trim() : latest;
  }

  if (system.includes("learning assistant")) {
    const ctx = (user.match(/\[1\][^\n]*\n([\s\S]*?)(?:\n\n---|\n\nQUESTION:)/) || [])[1] || "";
    if (!ctx) return "I could not find that in the material.";
    const first = ctx.split(/(?<=\.)\s/)[0];
    return `${first} [1]`;
  }

  return null;
};

http
  .createServer((req, res) => {
    let raw = "";
    req.on("data", (c) => (raw += c));
    req.on("end", () => {
      if (req.url === "/__mode" && req.method === "POST") { mode = JSON.parse(raw).mode; flakyUsed = false; return send(res, 200, { mode }); }
      if (req.url === "/__repeat" && req.method === "POST") { repeatOnce = true; return send(res, 200, { ok: true }); }
      if (req.url === "/__reset" && req.method === "POST") { requests = []; mode = "ok"; flakyUsed = false; repeatOnce = false; return send(res, 200, { ok: true }); }
      if (req.url.startsWith("/__last")) return send(res, 200, { count: requests.length, requests });
      if (!req.url.endsWith("/chat/completions")) return send(res, 404, { error: "not found" });

      const auth = req.headers.authorization || "";
      const body = JSON.parse(raw || "{}");
      requests.push({ auth: auth ? "present" : "missing", model: body.model, json: !!body.response_format, messages: body.messages });

      if (mode === "auth401" || auth !== "Bearer test-groq-key") return send(res, 401, { error: { message: "invalid api key" } });
      if (mode === "fail500") return send(res, 500, { error: { message: "boom" } });
      if (mode === "flaky429" && !flakyUsed) { flakyUsed = true; return send(res, 429, { error: { message: "rate limited" } }, { "retry-after": "0" }); }
      if (mode === "badjson") return send(res, 200, completion("Sure! here is my answer, not JSON"));

      const out = respond(body);
      if (out === null) return send(res, 400, { error: { message: "stub: unrecognised prompt" } });
      send(res, 200, completion(out));
    });
  })
  .listen(4010, "127.0.0.1", () => console.log("stub groq on :4010"));
