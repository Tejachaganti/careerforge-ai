import { lazy, Suspense } from "react";
import { Navigate, Route, Routes, useLocation } from "react-router-dom";
import ProtectedRoute from "./components/common/ProtectedRoute";
import PageLoader from "./components/common/PageLoader";
import MainLayout from "./layouts/MainLayout";

// Public pages
const LandingPage = lazy(() => import("./pages/LandingPage"));
const Login = lazy(() => import("./pages/Login"));
const Signup = lazy(() => import("./pages/Signup"));
const ForgotPassword = lazy(() => import("./pages/ForgotPassword"));
const ResetPassword = lazy(() => import("./pages/ResetPassword"));

// Main Dashboard & Career Command Center (Consolidated)
const Dashboard = lazy(() => import("./pages/Dashboard"));

// Opportunities (Unified Canonical Workspace)
const OpportunitiesPage = lazy(() => import("./pages/OpportunitiesPage"));

function RedirectToOpportunities({ defaultView }) {
  const location = useLocation();
  const params = new URLSearchParams(location.search);
  const rawTab = String(params.get("tab") || "").toLowerCase();
  if (!params.get("view")) {
    if (rawTab === "applications" || rawTab === "pipeline" || rawTab === "tracker") {
      params.set("view", "applications");
    } else if (rawTab === "matches" || rawTab === "match") {
      params.set("view", "matches");
    } else if (rawTab === "intelligence") {
      params.set("view", "intelligence");
    } else {
      params.set("view", defaultView);
    }
  }
  return <Navigate to={`/opportunities?${params.toString()}`} replace state={location.state} />;
}

// Learn & Practice
const LearningHubPage = lazy(() => import("./pages/LearningHubPage"));
const YouTubeLearningPage = lazy(() => import("./pages/YouTubeLearningPage"));
const AITutorPage = lazy(() => import("./pages/AITutorPage"));
const PracticeCenterPage = lazy(() => import("./pages/PracticeCenterPage"));
const CodingPlatformPage = lazy(() => import("./pages/CodingPlatformPage"));
const InterviewPrepPage = lazy(() => import("./pages/InterviewPrepPage"));
const CommunicationCoachPage = lazy(() => import("./pages/CommunicationCoachPage"));

// Career
const ProfilePage = lazy(() => import("./pages/ProfilePage"));
const ResumeAnalyzerPage = lazy(() => import("./pages/ResumeAnalyzerPage"));
const ResumeHistoryPage = lazy(() => import("./pages/ResumeHistoryPage"));
const CoverLetterPage = lazy(() => import("./pages/CoverLetterPage"));
const CareerRoadmapPage = lazy(() => import("./pages/CareerRoadmapPage"));
const SkillProgressPage = lazy(() => import("./pages/SkillProgressPage"));
const SkillGapAnalyzerPage = lazy(() => import("./pages/SkillGapAnalyzerPage"));
const NotesTasksPage = lazy(() => import("./pages/NotesTasksPage"));

// System & Workflows
const AutomationsPage = lazy(() => import("./pages/AutomationsPage"));
const SettingsPage = lazy(() => import("./pages/SettingsPage"));
const AnalyticsPage = lazy(() => import("./pages/AnalyticsPage"));
const ApprovalsPage = lazy(() => import("./pages/ApprovalsPage"));
const AgentActivityPage = lazy(() => import("./pages/AgentActivityPage"));
const AgentSettingsPage = lazy(() => import("./pages/AgentSettingsPage"));

function App() {
  return (
    <Suspense fallback={<PageLoader />}>
      <Routes>
        {/* Public Routes */}
        <Route path="/" element={<LandingPage />} />
        <Route path="/login" element={<Login />} />
        <Route path="/signup" element={<Signup />} />
        <Route path="/forgot-password" element={<ForgotPassword />} />
        <Route path="/reset-password/:token" element={<ResetPassword />} />

        {/* Protected Routes */}
        <Route element={<ProtectedRoute />}>
          <Route element={<MainLayout />}>
            {/* 1. HOME */}
            <Route path="/dashboard" element={<Dashboard />} />

            {/* 2. OPPORTUNITIES (Canonical Workspace & Legacy Redirects) */}
            <Route path="/opportunities" element={<OpportunitiesPage />} />
            <Route path="/jobs" element={<RedirectToOpportunities defaultView="discover" />} />
            <Route path="/job-tracker" element={<RedirectToOpportunities defaultView="discover" />} />
            <Route path="/job-match" element={<RedirectToOpportunities defaultView="matches" />} />
            <Route path="/job-match-analyzer" element={<RedirectToOpportunities defaultView="matches" />} />
            <Route path="/applications" element={<RedirectToOpportunities defaultView="applications" />} />

            {/* 3. LEARN & PRACTICE */}
            <Route path="/learning" element={<LearningHubPage />} />
            <Route path="/learning/topic/:topicSlug" element={<LearningHubPage />} />
            <Route path="/learning/path/:pathId" element={<LearningHubPage />} />
            <Route path="/learning/:tech" element={<LearningHubPage />} />
            <Route path="/learning/:tech/:topicSlug" element={<LearningHubPage />} />
            <Route path="/youtube-learning" element={<YouTubeLearningPage />} />
            <Route path="/ai-tutor" element={<AITutorPage />} />
            <Route path="/practice" element={<PracticeCenterPage />} />
            <Route path="/coding" element={<CodingPlatformPage />} />
            <Route path="/interview-prep" element={<InterviewPrepPage />} />
            <Route path="/communication" element={<CommunicationCoachPage />} />

            {/* 4. CAREER */}
            <Route path="/profile" element={<ProfilePage />} />
            <Route path="/profile-analyzer" element={<ProfilePage />} />
            <Route path="/resume-analyzer" element={<ResumeAnalyzerPage />} />
            <Route path="/resume-history" element={<ResumeHistoryPage />} />
            <Route path="/cover-letter" element={<CoverLetterPage />} />
            <Route path="/email-letter" element={<CoverLetterPage defaultFormat="email" />} />
            <Route path="/career-roadmap" element={<CareerRoadmapPage />} />
            <Route path="/skill-progress" element={<SkillProgressPage />} />
            <Route path="/skill-gap" element={<SkillGapAnalyzerPage />} />
            <Route path="/notes" element={<NotesTasksPage />} />
            <Route path="/notes-tasks" element={<Navigate to="/notes" replace />} />
            <Route path="/tasks" element={<Navigate to="/notes" replace />} />

            {/* 5. SYSTEM */}
            <Route path="/workflows" element={<AutomationsPage />} />
            <Route path="/automations" element={<Navigate to="/workflows" replace />} />
            <Route path="/settings" element={<SettingsPage />} />
            <Route path="/analytics" element={<AnalyticsPage />} />
            <Route path="/approvals" element={<ApprovalsPage />} />
            <Route path="/agent-activity" element={<AgentActivityPage />} />
            <Route path="/agent-settings" element={<AgentSettingsPage />} />

            {/* COMPATIBILITY REDIRECTS */}
            <Route path="/command-center" element={<Navigate to="/dashboard" replace />} />
            <Route path="/career-command-center" element={<Navigate to="/dashboard" replace />} />
            <Route path="/ai-assistant" element={<Navigate to="/dashboard" replace />} />
            <Route path="/evidence" element={<Navigate to="/profile" replace />} />
          </Route>
        </Route>

        {/* Fallback */}
        <Route path="*" element={<Navigate to="/login" replace />} />
      </Routes>
    </Suspense>
  );
}

export default App;
