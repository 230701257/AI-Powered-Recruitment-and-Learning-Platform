"""Generates test fixtures: real PDFs/DOCX/TXT plus corrupt files. Usage: python makeFixtures.py <outdir>"""
import sys, os, textwrap
from reportlab.lib.pagesizes import A4
from reportlab.pdfgen import canvas
from docx import Document

out = sys.argv[1]
os.makedirs(out, exist_ok=True)

def pdf(path, pages):
    c = canvas.Canvas(path, pagesize=A4)
    for text in pages:
        y = 800
        for raw in text.split("\n"):
            for line in (textwrap.wrap(raw, 95) or [""]):
                c.drawString(50, y, line); y -= 16
                if y < 50: break
        c.showPage()
    c.save()

pdf(f"{out}/resume.pdf", [
 "Priya Sharma - Backend Engineer\npriya@example.com\n\nSUMMARY\nBackend engineer with 4 years of experience building Node.js and Python services.\n\nSKILLS\nNode.js, TypeScript, PostgreSQL, Redis, Docker, Kubernetes, AWS\n\nEXPERIENCE\nSenior Engineer, Acme Payments (2021 - Present)\n- Built a payments ledger service handling 2M transactions per day\n- Reduced p99 latency by 40 percent using Redis caching\n\nPROJECTS\nRealtimeChat: WebSocket chat app using Node.js and Redis pub/sub\n\nEDUCATION\nB.Tech Computer Science, NIT Trichy, 2020"
])

pdf(f"{out}/jd.pdf", ["Job Description: Senior Backend Engineer\nWe need strong Node.js, system design and PostgreSQL skills.\nResponsibilities: design scalable APIs, mentor juniors, own reliability."])

pdf(f"{out}/ml_notes.pdf", [
 "Chapter 1: Gradient Descent\nGradient descent is an optimisation algorithm that iteratively moves parameters in the direction of the negative gradient of the loss function. The learning rate controls the step size. A learning rate that is too large can cause divergence while one that is too small makes training slow.\n\nStochastic gradient descent updates parameters using a single training example at a time which makes each update cheap but noisy.",
 "Chapter 2: Regularization\nRegularization reduces overfitting by penalising model complexity. L2 regularization adds the squared magnitude of weights to the loss and is also called weight decay. L1 regularization adds the absolute value of weights and encourages sparse solutions. Dropout randomly disables neurons during training to prevent co-adaptation.\n\nEarly stopping halts training when validation loss stops improving.",
])

pdf(f"{out}/db_notes.pdf", [
 "Chapter 1: Database Indexing\nA B-tree index keeps keys sorted so lookups, range scans and ordered traversals take logarithmic time. A covering index contains all columns required by a query so the table itself is never read. Too many indexes slow down writes because every insert must update each index.\n\nTransactions follow the ACID properties: atomicity, consistency, isolation and durability."
])

with open(f"{out}/notes.txt", "w") as f:
    f.write("Kubernetes basics\n\nA Pod is the smallest deployable unit in Kubernetes and wraps one or more containers that share network and storage. A Deployment manages a ReplicaSet which keeps the desired number of Pods running. Services give Pods a stable network identity and load balance traffic between them.")

d = Document(); d.add_heading("Operating Systems Notes", 1)
d.add_paragraph("A process is an instance of a running program with its own address space. A thread is a lightweight unit of execution that shares the memory of its process. Context switching saves the state of one task and restores another so the CPU can be multiplexed. Deadlock requires mutual exclusion, hold and wait, no preemption and circular wait.")
d.save(f"{out}/os_notes.docx")

# corrupt / invalid files
open(f"{out}/corrupt.pdf", "wb").write(b"%PDF-1.5\n\xef\xbf\xbd\xef\xbf\xbd garbage not a real pdf")
open(f"{out}/fake.pdf", "wb").write(b"this is plain text pretending to be a pdf")
open(f"{out}/empty.txt", "w").write("   \n\n  ")
pdf(f"{out}/blank.pdf", [""])
open(f"{out}/malware.exe", "wb").write(b"MZ\x90\x00")
open(f"{out}/big.txt", "wb").write(b"a " * (16 * 1024 * 1024 // 2))
print("fixtures written to", out)
