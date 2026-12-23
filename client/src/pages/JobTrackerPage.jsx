import { useLocation, useNavigate } from "react-router-dom";
import PageHeader from "../components/ui/PageHeader";
import JobTracker from "../components/jobs/JobTracker";
import SavedJobAlertsPanel from "../components/jobs/SavedJobAlertsPanel";
import { Button } from "../components/ui/DesignSystem";
import { FiArrowRight, FiSearch, FiLayers } from "react-icons/fi";

function JobTrackerPage({ mode: propMode }) {
  const location = useLocation();
  const navigate = useNavigate();

  // Resolve mode: propMode || route pathname || query parameter
  const searchParams = new URLSearchParams(location.search);
  const urlTab = searchParams.get("tab");

  const resolvedMode =
    propMode ||
    (location.pathname === "/applications" || urlTab === "applications" || urlTab === "pipeline"
      ? "applications"
      : location.pathname === "/jobs" || urlTab === "discover"
      ? "jobs"
      : "all");

  const isApplications = resolvedMode === "applications";
  const isJobs = resolvedMode === "jobs";

  let headerProps = {
    eyebrow: "Command Center",
    title: "Job Search & Applications",
    description: "Discover roles, understand your fit, and manage every application from one workspace.",
    action: null,
  };

  if (isApplications) {
    headerProps = {
      eyebrow: "Pipeline & Submissions",
      title: "Tracked Applications",
      description: "Manage every application, monitor stage progression, and review tailored application packages.",
      action: (
        <Button
          variant="outline"
          size="sm"
          onClick={() => navigate(location.pathname === "/opportunities" ? "/opportunities?view=discover" : "/jobs")}
          className="flex items-center gap-1.5"
        >
          <FiSearch className="text-indigo-600 text-xs" />
          Find More Jobs <FiArrowRight className="text-xs" />
        </Button>
      ),
    };
  } else if (isJobs) {
    headerProps = {
      eyebrow: "Opportunity Discovery",
      title: "Job Search & Opportunities",
      description: "Discover roles, understand your fit, and save opportunities to your application pipeline.",
      action: (
        <Button
          variant="outline"
          size="sm"
          onClick={() => navigate(location.pathname === "/opportunities" ? "/opportunities?view=applications" : "/applications")}
          className="flex items-center gap-1.5"
        >
          <FiLayers className="text-indigo-600 text-xs" />
          View Tracked Applications <FiArrowRight className="text-xs" />
        </Button>
      ),
    };
  }

  return (
    <>
      <PageHeader
        eyebrow={headerProps.eyebrow}
        title={headerProps.title}
        description={headerProps.description}
        actions={headerProps.action}
      />
      {isJobs && <div className="mb-6"><SavedJobAlertsPanel /></div>}
      <JobTracker mode={resolvedMode} />
    </>
  );
}

export default JobTrackerPage;
