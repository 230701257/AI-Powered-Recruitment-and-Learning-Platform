import {
  BrowserRouter,
  Routes,
  Route
} from "react-router-dom";

import LoginPage
from "./pages/LoginPage";

import StudentDashboard
from "./pages/StudentDashboard";

import RecruiterDashboard
from "./pages/RecruiterDashboard";

import InterviewPage
from "./pages/InterviewPage";

import InterviewResultPage
from "./pages/InterviewResultPage";

import ProtectedRoute
from "./routes/ProtectedRoute";

function App() {

  return (

    <BrowserRouter>

      <Routes>

        <Route
          path="/"
          element={<LoginPage />}
        />

        <Route
          path="/student-dashboard"
          element={
            <ProtectedRoute>
              <StudentDashboard />
            </ProtectedRoute>
          }
        />

        <Route
          path="/recruiter-dashboard"
          element={
            <ProtectedRoute>
              <RecruiterDashboard />
            </ProtectedRoute>
          }
        />

        <Route
          path="/interview/:interviewId"
          element={
            <ProtectedRoute>
              <InterviewPage />
            </ProtectedRoute>
          }
        />

        <Route
          path="/interview-result"
          element={
            <ProtectedRoute>
              <InterviewResultPage />
            </ProtectedRoute>
          }
        />

      </Routes>

    </BrowserRouter>

  );

}

export default App;