import { useEffect, useRef, useState } from "react";
import { Link, Outlet, useLocation, useNavigate } from "react-router-dom";
import {
  FiChevronDown,
  FiCommand,
  FiLogOut,
  FiMenu,
  FiSearch,
  FiSettings,
  FiUser,
} from "react-icons/fi";
import api from "../services/api";
import navigationService from "../services/navigation.service";
import Sidebar from "../components/common/Sidebar";
import { NotificationDropdown } from "../components/common/NotificationDropdown";
import { CareerForgeCopilot } from "../components/ai/CareerForgeCopilot";

const pageTitles = {
  dashboard: "Career Command Center",
  opportunities: "Opportunities Workspace",
  "job-tracker": "Jobs & Applications",
  jobs: "Jobs & Opportunities",
  "job-match": "Job Match",
  "job-match-analyzer": "Job Match Analyzer",
  applications: "Tracked Applications",
  "resume-analyzer": "Resume Analyzer",
  "resume-history": "Resume History",
  "cover-letter": "Cover Letters",
  "email-letter": "Application Email",
  "career-roadmap": "Career Roadmap",
  "interview-prep": "Mock Interview Studio",
  learning: "Learning Hub",
  "youtube-learning": "YouTube AI Tutor",
  "ai-tutor": "AI Tutor",
  practice: "Practice Center",
  coding: "Coding Platform",
  "skill-progress": "Skill Progress",
  communication: "Communication & English",
  profile: "Profile & Identity",
  "profile-analyzer": "Profile & Identity",
  analytics: "Analytics",
  settings: "Settings",
  workflows: "Workflows",
  automations: "Workflows",
  approvals: "Approvals",
  "agent-activity": "Agent Activity",
  "agent-settings": "Agent Settings",
  "skill-gap": "Skill Gaps",
};

export function MainLayout() {
  const navigate = useNavigate();
  const location = useLocation();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [showProfileMenu, setShowProfileMenu] = useState(false);
  const [profile, setProfile] = useState({});
  const [navPreferences, setNavPreferences] = useState({
    hiddenItems: [],
    orderedItems: [],
    version: 1,
    isCustomized: false,
  });
  const profileMenuRef = useRef(null);

  const pageKey = location.pathname.split("/").filter(Boolean)[0] || "dashboard";
  const pageTitle = pageTitles[pageKey] || "CareerForge Workspace";

  useEffect(() => {
    let active = true;
    api
      .get("/profile")
      .then(({ data }) => {
        if (active && data) setProfile(data);
      })
      .catch(() => {});
    navigationService
      .getPreferences()
      .then((prefs) => {
        if (active && prefs) setNavPreferences(prefs);
      })
      .catch(() => {});

    const handleNavUpdate = (e) => {
      if (e.detail) {
        setNavPreferences(e.detail);
      } else {
        navigationService
          .getPreferences()
          .then((prefs) => {
            if (active && prefs) setNavPreferences(prefs);
          })
          .catch(() => {});
      }
    };

    window.addEventListener("careerforge:nav-updated", handleNavUpdate);
    return () => {
      active = false;
      window.removeEventListener("careerforge:nav-updated", handleNavUpdate);
    };
  }, []);

  useEffect(() => {
    document.body.style.overflow = sidebarOpen ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [sidebarOpen]);

  useEffect(() => {
    const handleDismiss = (event) => {
      if (event.key === "Escape") {
        setSidebarOpen(false);
        setShowProfileMenu(false);
      }
      if (event.key?.toLowerCase() === "k" && (event.metaKey || event.ctrlKey)) {
        event.preventDefault();
        window.dispatchEvent(new Event("careerforge:open-copilot"));
      }
      if (profileMenuRef.current && !profileMenuRef.current.contains(event.target)) {
        setShowProfileMenu(false);
      }
    };

    document.addEventListener("keydown", handleDismiss);
    document.addEventListener("mousedown", handleDismiss);
    return () => {
      document.removeEventListener("keydown", handleDismiss);
      document.removeEventListener("mousedown", handleDismiss);
    };
  }, []);

  const fullName = profile?.fullName?.trim() || profile?.name?.trim() || "Your Workspace";
  const firstName = fullName.split(" ")[0];
  const initial = firstName.charAt(0).toUpperCase();

  const handleLogout = () => {
    localStorage.removeItem("careerforge_token");
    localStorage.removeItem("careerforge_user");
    navigate("/login", { replace: true });
  };

  const openCopilot = () => window.dispatchEvent(new Event("careerforge:open-copilot"));

  return (
    <div className="cf-app-shell">
      {/* Mobile navigation off-canvas drawer */}
      {sidebarOpen && (
        <>
          <button
            type="button"
            aria-label="Close navigation"
            className="cf-mobile-scrim"
            onClick={() => setSidebarOpen(false)}
          />
          <div id="careerforge-mobile-navigation" className="cf-mobile-sidebar" role="dialog" aria-modal="true" aria-label="Mobile Navigation">
            <Sidebar closeSidebar={() => setSidebarOpen(false)} preferences={navPreferences} />
          </div>
        </>
      )}

      {/* Desktop fixed sidebar */}
      <div className="cf-desktop-sidebar">
        <Sidebar preferences={navPreferences} />
      </div>

      {/* Main app body */}
      <div className="cf-app-main">
        {/* Sticky top navigation bar */}
        <header className="cf-topbar">
          <div className="cf-topbar-leading">
            <button
              className="cf-mobile-menu"
              type="button"
              aria-label="Open navigation"
              aria-controls="careerforge-mobile-navigation"
              aria-expanded={sidebarOpen}
              onClick={() => setSidebarOpen(true)}
            >
              <FiMenu />
            </button>
            <Link to="/dashboard" className="cf-topbar-brand">
              <span className="cf-brand-mark">C</span>
              <span>
                CareerForge<span className="cf-brand-suffix">.ai</span>
              </span>
            </Link>
            <span className="cf-topbar-divider" />
            <div className="cf-page-heading">
              <span>WORKSPACE</span>
              <strong>{pageTitle}</strong>
            </div>
          </div>

          <div className="cf-topbar-actions">
            {/* Global Search (Ctrl+K) */}
            <button
              className="cf-search-trigger"
              type="button"
              onClick={openCopilot}
              aria-label="Search or ask anything (Ctrl+K)"
            >
              <FiSearch className="text-slate-400 text-sm" />
              <span>Search or ask anything...</span>
              <kbd>
                <FiCommand className="text-[10px]" /> Ctrl K
              </kbd>
            </button>

            {/* Notifications */}
            <NotificationDropdown />

            {/* User profile dropdown */}
            <div className="cf-profile-wrap" ref={profileMenuRef}>
              <button
                className="cf-profile-trigger"
                type="button"
                aria-expanded={showProfileMenu}
                aria-haspopup="true"
                onClick={() => setShowProfileMenu((prev) => !prev)}
              >
                {profile?.profileImage ? (
                  <img src={profile.profileImage} alt={fullName} />
                ) : (
                  <span className="cf-profile-avatar">{initial}</span>
                )}
                <span className="cf-profile-name">{firstName}</span>
                <FiChevronDown className={`cf-profile-chevron${showProfileMenu ? " is-open" : ""}`} />
              </button>

              {showProfileMenu && (
                <div className="cf-profile-menu" role="menu">
                  <div className="cf-profile-menu-header">
                    <strong>{fullName}</strong>
                    <small>{profile?.email || "Signed in candidate"}</small>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      setShowProfileMenu(false);
                      navigate("/profile");
                    }}
                    role="menuitem"
                  >
                    <FiUser /> Profile & Identity
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setShowProfileMenu(false);
                      navigate("/settings");
                    }}
                    role="menuitem"
                  >
                    <FiSettings /> Account Settings
                  </button>

                  <div className="border-t border-slate-100 my-1" />

                  <button
                    type="button"
                    className="text-rose-600 hover:bg-rose-50 hover:text-rose-700"
                    onClick={handleLogout}
                    role="menuitem"
                  >
                    <FiLogOut /> Sign Out
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Main Content Viewport */}
        <main className="cf-main">
          <div className="cf-main-content">
            <Outlet />
          </div>
        </main>
      </div>

      {/* Floating Bottom-Right CareerForge Bot Assistant */}
      <CareerForgeCopilot />
    </div>
  );
}

export default MainLayout;
