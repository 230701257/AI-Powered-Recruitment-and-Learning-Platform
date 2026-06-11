import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import studentRoutes from "./routes/studentRoutes";
import authRoutes from "./routes/authRoutes";
import { testDbConnection } from "./config/testDb";
import { authenticate } from "./middleware/authMiddleware";
import path from "path";
import interviewRoutes
from "./routes/interviewRoutes";
import aiRoutes from "./routes/aiRoutes";
import answerRoutes
from "./routes/answerRoutes";
import reportRoutes
from "./routes/reportRoutes";
import recruiterRoutes
from "./routes/recruiterRoutes";
import templateRoutes
from "./routes/templateRoutes";
import dashboardRoutes
from "./routes/dashboardRoutes";


dotenv.config();

const app = express();

app.use(cors());
app.use(express.json());
app.use("/api/auth", authRoutes);
app.use("/api/student", studentRoutes);
app.use(
  "/api/interviews",
  interviewRoutes
);
app.use(
  "/api/ai",
  aiRoutes
);
app.use(
  "/api/interviews",
  answerRoutes
);
app.use(
  "/api/interviews",
  reportRoutes
);
app.use(
  "/api/recruiters",
  recruiterRoutes
);
app.use(
  "/api/templates",
  templateRoutes
);
app.use(
  "/api/dashboard",
  dashboardRoutes
);
app.get("/", (_, res) => {
  res.send("AI Interview Platform Backend Running");
});
app.get(
  "/profile",
  authenticate,
  (req, res) => {
    res.json({
      message: "Protected Route Accessed",
      user: (req as any).user,
    });
  }
);
testDbConnection();

const PORT = process.env.PORT || 5000;

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
app.use(
  "/uploads",
  express.static(
    path.join(
      __dirname,
      "../uploads"
    )
  )
);