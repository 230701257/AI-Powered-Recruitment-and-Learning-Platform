import express from "express";
import cors from "cors";
import helmet from "helmet";
import fs from "fs";
import { assertRequiredEnv, env } from "./config/env";
import { testDbConnection } from "./config/testDb";
import { runMigrations } from "./db/migrate";
import { logger } from "./utils/logger";
import { authenticate } from "./middleware/authMiddleware";
import { errorHandler, notFoundHandler } from "./middleware/errorHandler";
import { recoverInterruptedIngestions } from "./services/learningService";
import authRoutes from "./routes/authRoutes";
import studentRoutes from "./routes/studentRoutes";
import interviewRoutes from "./routes/interviewRoutes";
import aiRoutes from "./routes/aiRoutes";
import recruiterRoutes from "./routes/recruiterRoutes";
import templateRoutes from "./routes/templateRoutes";
import dashboardRoutes from "./routes/dashboardRoutes";
import learningRoutes from "./routes/learningRoutes";

assertRequiredEnv();

export const app = express();

app.set("trust proxy", 1);
app.use(helmet());
app.use(
  cors({
    origin: (origin, cb) => {
      // allow non-browser clients (no Origin header) and configured origins
      if (!origin || env.corsOrigins.includes(origin)) return cb(null, true);
      cb(new Error(`Origin ${origin} not allowed by CORS`));
    },
  })
);
app.use(express.json({ limit: "1mb" }));

app.get("/", (_req, res) => {
  res.send("AI Interview Platform Backend Running");
});
app.get("/healthz", (_req, res) => {
  res.json({ status: "ok" });
});
app.get("/profile", authenticate, (req, res) => {
  res.json({ message: "Protected Route Accessed", user: req.user });
});

app.use("/api/auth", authRoutes);
app.use("/api/student", studentRoutes);
app.use("/api/interviews", interviewRoutes);
app.use("/api/ai", aiRoutes);
app.use("/api/recruiters", recruiterRoutes);
app.use("/api/templates", templateRoutes);
app.use("/api/dashboard", dashboardRoutes);
app.use("/api/learning", learningRoutes);
// NOTE: uploaded files (resumes, learning material) are deliberately NOT served statically;
// resumes are available only to their owner through GET /api/student/resume/file.

app.use(notFoundHandler);
app.use(errorHandler);

const start = async () => {
  fs.mkdirSync(env.uploads.dir, { recursive: true });

  const dbOk = await testDbConnection();
  if (dbOk) {
    if (env.runMigrationsOnStart) {
      try {
        await runMigrations();
      } catch (e) {
        logger.error("Database migration failed", e);
        process.exit(1);
      }
    }
    await recoverInterruptedIngestions().catch((e) => logger.warn("Ingestion recovery skipped", e));
  } else {
    logger.error("Starting without a database connection; API calls will fail until MySQL is reachable");
  }

  if (!env.groq.apiKey) logger.warn("GROQ_API_KEY is not set: AI features will return 503 until it is configured");

  app.listen(env.port, () => {
    logger.info(`Server running on port ${env.port}`);
  });
};

if (require.main === module) {
  void start();
}
