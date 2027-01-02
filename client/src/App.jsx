import { Navigate, Route, Routes } from "react-router-dom";
import ProtectedRoute from "./components/common/ProtectedRoute";

import MainLayout from "./layouts/MainLayout";

import Login from "./pages/Login";
import Signup from "./pages/Signup";
import ForgotPassword from "./pages/ForgotPassword";
import ResetPassword from "./pages/ResetPassword";

import Dashboard from "./pages/Dashboard";
import AIAssistantPage from "./pages/AIAssistantPage";
import JobTrackerPage from "./pages/JobTrackerPage";
import ResumeAnalyzerPage from "./pages/ResumeAnalyzerPage";
import ResumeHistoryPage from "./pages/ResumeHistoryPage";
import LearningHubPage from "./pages/LearningHubPage";
import MockInterviewPage from "./pages/MockInterviewPage";
import AnalyticsPage from "./pages/AnalyticsPage";
import ProfilePage from "./pages/ProfilePage";
import SettingsPage from "./pages/SettingsPage";
import CareerRoadmapPage from "./pages/CareerRoadmapPage";
import CoverLetterPage from "./pages/CoverLetterPage";
import SkillGapAnalyzerPage from "./pages/SkillGapAnalyzerPage";
import NotesTasksPage from "./pages/NotesTasksPage";
import CommunicationCoachPage from "./pages/CommunicationCoachPage";
import PracticeCenterPage from "./pages/PracticeCenterPage";

function App() {
  return (
    <Routes>
      {/* Public Routes */}
      <Route path="/" element={<Navigate to="/login" replace />} />

      <Route path="/login" element={<Login />} />

      <Route path="/signup" element={<Signup />} />

      <Route
        path="/forgot-password"
        element={<ForgotPassword />}
      />

      <Route
        path="/reset-password/:token"
        element={<ResetPassword />}
      />

      {/* Protected Routes */}
      <Route element={<ProtectedRoute />}>
        <Route element={<MainLayout />}>
          <Route path="/dashboard" element={<Dashboard />} />

          <Route
            path="/ai-assistant"
            element={<AIAssistantPage />}
          />

          <Route
            path="/job-tracker"
            element={<JobTrackerPage />}
          />

          <Route
            path="/resume-analyzer"
            element={<ResumeAnalyzerPage />}
          />

          <Route
            path="/resume-history"
            element={<ResumeHistoryPage />}
          />

          <Route
            path="/learning-hub"
            element={<LearningHubPage />}
          />
          <Route
            path="/interview-prep"
            element={<LearningHubPage />}
          />
          <Route
            path="/mock-interview"
            element={<MockInterviewPage />}
          />

          <Route
            path="/analytics"
            element={<AnalyticsPage />}
          />

          <Route
            path="/profile"
            element={<ProfilePage />}
          />

          <Route
            path="/settings"
            element={<SettingsPage />}
          />

          <Route
            path="/career-roadmap"
            element={<CareerRoadmapPage />}
          />

          <Route
            path="/cover-letter"
            element={<CoverLetterPage />}
          />

          <Route
            path="/skill-gap"
            element={<SkillGapAnalyzerPage />}
          />

          <Route
            path="/notes"
            element={<NotesTasksPage />}
          />

          <Route
            path="/communication"
            element={<CommunicationCoachPage />}
          />

          <Route
            path="/practice"
            element={<PracticeCenterPage />}
          />
        </Route>
      </Route>

      {/* Fallback */}
      <Route
        path="*"
        element={<Navigate to="/login" replace />}
      />
    </Routes>
  );
}

export default App;