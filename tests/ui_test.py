import os, re, sys, time
os.environ.setdefault("PLAYWRIGHT_BROWSERS_PATH", "/opt/pw-browsers")
from playwright.sync_api import sync_playwright, expect

BASE = os.environ.get("UI_URL", "http://localhost:5173")
FIX = os.environ.get("FIXTURES", "/tmp/fixtures")
uid = str(int(time.time()))[-6:]
passed, failed = 0, []
def check(name, cond, detail=""):
    global passed
    if cond: passed += 1; print("  PASS ", name)
    else: failed.append(name); print("  FAIL ", name, detail)

console_errors = []
with sync_playwright() as p:
    browser = p.chromium.launch(args=["--no-sandbox"])

    def new_ctx(w=1280, h=900):
        ctx = browser.new_context(viewport={"width": w, "height": h})
        page = ctx.new_page()
        page.on("console", lambda m: console_errors.append(m.text) if m.type == "error" else None)
        page.on("pageerror", lambda e: console_errors.append(str(e)))
        return ctx, page

    # ---------------------------------------------------------------- recruiter
    print("== Recruiter journey (UI)")
    rctx, rp = new_ctx()
    rp.goto(BASE)
    rp.get_by_role("link", name="Create an account").click()
    rp.get_by_role("button", name="I'm a recruiter").click()
    rp.get_by_label("Full name").fill("Rita Recruiter")
    rp.get_by_label("Email").fill(f"rita{uid}@ui.dev")
    rp.get_by_label("Password").fill("Passw0rdUI1")
    rp.get_by_label("Company").fill("Acme Corp")
    rp.get_by_role("button", name="Create account").click()
    rp.wait_for_url("**/recruiter-dashboard")
    check("recruiter registered and landed on dashboard", "Recruitment" in rp.inner_text("h4"))

    # client-side validation
    rp.get_by_role("button", name="Create interview").click()
    check("form validation message shown", rp.get_by_text("Give the interview a title.").is_visible())

    rp.get_by_label("Interview title").fill("Backend Engineer Screen")
    rp.get_by_label("Job role").fill("Senior Backend Engineer")
    rp.get_by_label("Required skills").fill("Node.js, PostgreSQL, System Design")
    rp.get_by_label("Optional skills").fill("Redis")
    with rp.expect_response("**/templates/extract-jd") as r:
        rp.locator('input[type=file]').first.set_input_files(f"{FIX}/jd.pdf")
    check("JD import calls backend OK", r.value.status == 200)
    check("JD text appears in textarea", "Node.js" in rp.get_by_label("Job description").input_value())
    rp.get_by_label("Number of questions").fill("3")
    rp.get_by_label("Time limit (minutes)").fill("30")
    rp.get_by_role("button", name="Create interview").click()
    rp.get_by_text("Interview code:").wait_for()
    code = rp.locator("strong").first.inner_text().strip()
    check("interview code displayed (8 chars)", re.fullmatch(r"[A-Z0-9]{8}", code) is not None, code)
    check("interview appears in table", rp.get_by_role("cell", name="Backend Engineer Screen").is_visible())
    rp.screenshot(path="/tmp/shots/01_recruiter_dashboard.png", full_page=True)

    # ---------------------------------------------------------------- student
    print("== Student journey (UI)")
    sctx, sp = new_ctx()
    sp.goto(BASE + "/register")
    sp.get_by_label("Full name").fill("Sam Student")
    sp.get_by_label("Email").fill(f"sam{uid}@ui.dev")
    sp.get_by_label("Password").fill("short")
    sp.get_by_role("button", name="Create account").click()
    check("weak password blocked client-side", sp.get_by_text("at least 8 characters and include").is_visible())
    sp.get_by_label("Password").fill("Passw0rdUI1")
    sp.get_by_role("button", name="Create account").click()
    sp.wait_for_url("**/student-dashboard")
    sp.get_by_role("heading", name="Your interviews").wait_for()
    check("student registered and landed on dashboard", True)

    # route guard: student cannot open recruiter dashboard
    sp.goto(BASE + "/recruiter-dashboard")
    sp.wait_for_url("**/student-dashboard")
    check("route guard redirects student away from recruiter page", True)

    with sp.expect_response("**/student/resume") as r:
        sp.locator('input[type=file]').first.set_input_files(f"{FIX}/resume.pdf")
    check("resume upload OK", r.value.status == 200)
    sp.get_by_text("Detected from your resume").wait_for()
    check("resume skills shown as chips", sp.get_by_text("Node.js", exact=True).first.is_visible() and sp.get_by_text("Redis", exact=True).first.is_visible())
    # bad file
    with sp.expect_response("**/student/resume") as r:
        sp.locator('input[type=file]').first.set_input_files(f"{FIX}/fake.pdf")
    sp.get_by_text("not a valid PDF").wait_for(timeout=5000)
    check("fake PDF rejected with message in UI", r.value.status == 400)
    sp.screenshot(path="/tmp/shots/02_student_dashboard.png", full_page=True)

    # join with wrong then right code
    sp.get_by_label("Interview code").fill("ZZZZZZZZ")
    sp.get_by_role("button", name="Join", exact=True).click()
    check("invalid code shows error toast", sp.get_by_text("Invalid interview code").is_visible())
    sp.get_by_label("Interview code").fill(code)
    sp.get_by_role("button", name="Join", exact=True).click()
    sp.wait_for_url("**/interview/*")
    sp.get_by_text("RealtimeChat").first.wait_for(timeout=15000)
    check("joined interview page, personalised first question", True)
    check("timer + progress visible", sp.get_by_text("Question 1 of 3").is_visible() and sp.get_by_text("⏱").is_visible())
    sp.screenshot(path="/tmp/shots/03_interview_q1.png", full_page=True)

    long_answer = ("I would scale WebSockets horizontally with Redis pub/sub so each node subscribes to channels, use sticky sessions at the "
                   "load balancer, heartbeat pings, backpressure handling and connection draining during deploys, and Prometheus metrics for monitoring.")
    box = sp.get_by_placeholder("Type your answer")
    # empty answer: submit disabled
    check("submit disabled with empty answer", sp.get_by_role("button", name="Submit answer").is_disabled())
    box.fill(long_answer)
    sp.get_by_role("button", name="Submit answer").click()
    sp.get_by_text("Question 2 of 3").wait_for(timeout=20000)
    check("advanced to question 2 after submit", True)
    check("previous answer + score chip shown in transcript", sp.get_by_text("85/100").first.is_visible())
    sp.get_by_placeholder("Type your answer").fill("Short answer.")
    sp.get_by_role("button", name="Submit answer").click()
    sp.get_by_text("Question 3 of 3").wait_for(timeout=20000)
    # reload mid-interview: state must resume from server
    sp.reload()
    sp.get_by_text("Question 3 of 3").wait_for(timeout=15000)
    check("page reload resumes the interview (history preserved)", sp.get_by_text("Short answer.").first.is_visible())
    sp.get_by_placeholder("Type your answer").fill(long_answer)
    sp.get_by_role("button", name="Submit final answer").click()
    sp.wait_for_url("**/report", timeout=30000)
    sp.get_by_text("Interview evaluation").wait_for(timeout=30000)
    check("report page shown after final answer", True)
    report_path = "/" + sp.url.split("/", 3)[3]
    body = sp.inner_text("body")
    check("report shows overall 65, skill section, strengths, learning topics, disclaimer",
          "65" in body and "Skill-wise performance" in body and "Strengths" in body and "Suggested learning topics" in body and "not a definitive hiring decision" in body)
    check("communication shown as N/A (not invented)", "N/A" in body)
    sp.get_by_text("Q1.").first.click()
    check("evidence accordion expands with the real answer", sp.get_by_text("Redis pub/sub").first.is_visible())
    sp.screenshot(path="/tmp/shots/04_report.png", full_page=True)

    # recruiter sees the candidate report
    rp.reload()
    rp.get_by_text("Sam Student").wait_for()
    check("recruiter dashboard lists candidate with score", rp.get_by_text("Sam Student").is_visible())
    rp.get_by_role("button", name="View report").click()
    rp.get_by_text("Interview evaluation").wait_for(timeout=15000)
    check("recruiter can open the candidate report", rp.get_by_text("Question-by-question evidence").is_visible())
    rp.screenshot(path="/tmp/shots/05_recruiter_dashboard_with_report.png", full_page=True)

    # ---------------------------------------------------------------- learning
    print("== Learning journey (UI)")
    sp.goto(BASE + "/learning")
    sp.get_by_text("Learning assistant").first.wait_for()
    check("empty state before upload", sp.get_by_text("No documents yet").is_visible())
    sp.locator('input[type=file]').first.set_input_files([f"{FIX}/ml_notes.pdf", f"{FIX}/blank.pdf"])
    sp.get_by_text(re.compile(r"Ready · \d+ chunks")).first.wait_for(timeout=30000)
    check("document reaches Ready with chunk count (status polling works)", True)
    sp.get_by_text("Failed").first.wait_for(timeout=30000)
    check("text-less PDF shows Failed + reason", sp.get_by_text(re.compile("No readable text")).first.is_visible())
    sp.get_by_placeholder("Ask a question").fill("What does L2 regularization do to the weights?")
    sp.get_by_role("button", name="Ask", exact=True).click()
    sp.get_by_text(re.compile(r"\[1\] ml_notes\.pdf")).first.wait_for(timeout=30000)
    check("answer rendered with inline [1] citation", sp.get_by_text(re.compile(r"\[1\]$")).first.is_visible() or "[1]" in sp.locator(".answer-text").last.inner_text())
    check("source chip shows document name + page", sp.get_by_text(re.compile(r"\[1\] ml_notes\.pdf · p\.2")).first.is_visible())
    sp.get_by_text("Sources", exact=True).first.click()
    check("source snippet expands", sp.get_by_text(re.compile(r"relevance \d+%")).first.is_visible())
    sp.get_by_placeholder("Ask a question").fill("What is the capital of France and its population?")
    sp.get_by_role("button", name="Ask", exact=True).click()
    try:
        sp.get_by_text("Not found in your material").wait_for(timeout=30000)
    except Exception:
        sp.screenshot(path="/tmp/shots/debug_learning.png", full_page=True); raise
    check("out-of-scope question flagged 'Not found in your material'", True)
    sp.screenshot(path="/tmp/shots/06_learning.png", full_page=True)
    sp.get_by_text("What does L2 regularization").first.click()  # reopen conversation from history list
    check("conversation history list works", sp.get_by_text("Conversations").is_visible())

    # ---------------------------------------------------------------- mobile
    print("== Responsive (390px)")
    mctx, mp = new_ctx(390, 844)
    mp.goto(BASE)
    mp.get_by_label("Email").fill(f"sam{uid}@ui.dev"); mp.get_by_label("Password").fill("Passw0rdUI1")
    mp.get_by_role("button", name="Sign in").click()
    mp.wait_for_url("**/student-dashboard")
    for path, name in [("/student-dashboard", "student dashboard"), ("/learning", "learning page"), (report_path, "report page")]:
        mp.goto(BASE + path); mp.wait_for_timeout(1200)
        overflow = mp.evaluate("document.documentElement.scrollWidth - window.innerWidth")
        check(f"no horizontal overflow on mobile: {name}", overflow <= 1, f"overflow={overflow}px")
        mp.screenshot(path=f"/tmp/shots/m_{name.replace(' ','_')}.png", full_page=True)

    mctx2, mrp = new_ctx(390, 844)
    mrp.goto(BASE)
    mrp.get_by_label("Email").fill(f"rita{uid}@ui.dev"); mrp.get_by_label("Password").fill("Passw0rdUI1")
    mrp.get_by_role("button", name="Sign in").click()
    mrp.wait_for_url("**/recruiter-dashboard")
    mrp.get_by_text("Sam Student").wait_for()
    ov = mrp.evaluate("document.documentElement.scrollWidth - window.innerWidth")
    check("no page-level horizontal overflow on mobile: recruiter dashboard (tables scroll inside their container)", ov <= 1, f"overflow={ov}px")
    mrp.screenshot(path="/tmp/shots/m_recruiter_dashboard.png", full_page=True)
    for path, name in [("/", "login"), ("/register", "register")]:
        mrp2 = mctx2.new_page(); mrp2.goto(BASE + path); 
        mrp2.evaluate("localStorage.clear()"); mrp2.goto(BASE + path); mrp2.wait_for_timeout(500)
        ov = mrp2.evaluate("document.documentElement.scrollWidth - window.innerWidth")
        check(f"no horizontal overflow on mobile: {name}", ov <= 1, f"overflow={ov}px")

    # logout
    sp.get_by_role("button", name="Logout").click()
    sp.wait_for_url(BASE + "/")
    check("logout returns to login", sp.get_by_role("button", name="Sign in").is_visible())
    sp.goto(BASE + "/learning")
    sp.wait_for_url(BASE + "/")
    check("protected route redirects when logged out", True)

    browser.close()

noise = [e for e in console_errors if "favicon" not in e.lower()]
# expected: browser logs failed XHRs (4xx) from the negative tests we deliberately triggered
unexpected = [e for e in noise if not re.search(r"status of (400|401|403|404|409)|Failed to load resource", e)]
check("no unexpected JS errors in console", not unexpected, unexpected[:3])
print(f"\n==== UI: {passed} passed, {len(failed)} failed ====")
if failed: print("Failed:", *failed, sep="\n - "); sys.exit(1)
