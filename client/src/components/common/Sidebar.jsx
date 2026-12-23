import { useState, useEffect } from "react";
import { NavLink } from "react-router-dom";
import {
  FiHome,
  FiBriefcase,
  FiCheckSquare,
  FiBookOpen,
  FiYoutube,
  FiCode,
  FiAward,
  FiMic,
  FiUser,
  FiFileText,
  FiEdit3,
  FiCompass,
  FiTrendingUp,
  FiRotateCcw,
  FiSettings,
  FiZap,
} from "react-icons/fi";
import navigationService from "../../services/navigation.service";

const navSections = [
  {
    title: "HOME",
    items: [
      {
        icon: FiHome,
        name: "Dashboard",
        path: "/dashboard",
      },
    ],
  },
  {
    title: "OPPORTUNITIES",
    items: [
      {
        icon: FiBriefcase,
        name: "Opportunities",
        path: "/opportunities",
      },
    ],
  },
  {
    title: "LEARN & PRACTICE",
    items: [
      {
        icon: FiBookOpen,
        name: "Learning Hub",
        path: "/learning",
      },
      {
        icon: FiYoutube,
        name: "YouTube AI Tutor",
        path: "/youtube-learning",
      },
      {
        icon: FiCheckSquare,
        name: "Practice Center",
        path: "/practice",
      },
      {
        icon: FiCode,
        name: "Coding Platform",
        path: "/coding",
      },
      {
        icon: FiAward,
        name: "Interview Prep",
        path: "/interview-prep",
      },
      {
        icon: FiMic,
        name: "Communication & English",
        path: "/communication",
      },
    ],
  },
  {
    title: "CAREER",
    items: [
      {
        icon: FiUser,
        name: "Profile",
        path: "/profile",
      },
      {
        icon: FiFileText,
        name: "Resume Analyzer",
        path: "/resume-analyzer",
      },
      {
        icon: FiEdit3,
        name: "Cover Letter",
        path: "/cover-letter",
      },
      {
        icon: FiCompass,
        name: "Career Roadmap",
        path: "/career-roadmap",
      },
      {
        icon: FiTrendingUp,
        name: "Skill Progress",
        path: "/skill-progress",
      },
      {
        icon: FiCheckSquare,
        name: "Notes & Tasks",
        path: "/notes",
      },
    ],
  },
  {
    title: "SYSTEM",
    items: [
      {
        icon: FiRotateCcw,
        name: "Workflows",
        path: "/workflows",
        aliasText: "Automations",
      },
      {
        icon: FiSettings,
        name: "Settings",
        path: "/settings",
      },
    ],
  },
];

export function Sidebar({ closeSidebar, preferences: externalPreferences }) {
  const [internalPreferences, setInternalPreferences] = useState({
    hiddenItems: [],
    orderedItems: [],
    version: 1,
    isCustomized: false,
  });

  const preferences = externalPreferences ?? internalPreferences;

  useEffect(() => {
    if (externalPreferences !== undefined) {
      return undefined;
    }

    let active = true;
    navigationService.getPreferences().then((prefs) => {
      if (active) setInternalPreferences(prefs);
    }).catch((error) => console.warn("Could not load navigation preferences:", error));

    const handleNavUpdate = (e) => {
      if (e.detail) {
        setInternalPreferences(e.detail);
      } else {
        navigationService.getPreferences().then((prefs) => {
          if (active) setInternalPreferences(prefs);
        }).catch((error) => console.warn("Could not reload navigation preferences:", error));
      }
    };

    window.addEventListener("careerforge:nav-updated", handleNavUpdate);
    return () => {
      active = false;
      window.removeEventListener("careerforge:nav-updated", handleNavUpdate);
    };
  }, [externalPreferences]);

  const hiddenSet = new Set(preferences.hiddenItems || []);

  const handleResetNav = async () => {
    const reset = await navigationService.resetPreferences();
    setInternalPreferences(reset);
  };

  return (
    <aside className="cf-sidebar-shell z-40 flex h-screen w-full flex-col justify-between overflow-y-auto px-3.5 py-5 lg:fixed lg:left-0 lg:w-[256px]">
      <div>
        {/* Brand Header */}
        <NavLink
          to="/dashboard"
          onClick={() => closeSidebar?.()}
          className="flex items-center gap-3 px-2 pb-4 mb-3 border-b border-slate-200 group"
        >
          <div className="cf-brand-mark flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-indigo-600 text-white font-bold text-sm shadow-sm transition-transform group-hover:scale-105">
            C
          </div>
          <div>
            <h1 className="text-sm font-bold tracking-tight text-slate-900 flex items-center gap-0.5">
              CareerForge<span className="text-indigo-600">.ai</span>
            </h1>
            <p className="text-[9px] font-semibold tracking-wider uppercase text-slate-500">
              AI CAREER OPERATING SYSTEM
            </p>
          </div>
        </NavLink>

        {/* Navigation Sections */}
        <nav className="space-y-4 pt-1" aria-label="Sidebar Navigation">
          {navSections.map((section) => {
            const visibleItems = section.items.filter((item) => {
              const key = item.path.replace(/^\//, "");
              return !hiddenSet.has(key);
            });

            if (visibleItems.length === 0) return null;

            return (
              <div key={section.title} className="space-y-1">
                <p className="px-2.5 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                  {section.title}
                </p>

                <div className="space-y-0.5">
                  {visibleItems.map((item) => {
                    const Icon = item.icon;
                    return (
                      <NavLink
                        key={item.path}
                        to={item.path}
                        onClick={() => closeSidebar?.()}
                        className={({ isActive }) =>
                          `group flex items-center justify-between gap-2.5 rounded-lg px-2.5 py-1.5 text-xs transition-all ${
                            isActive
                              ? "cf-nav-active bg-[#F4F3FF] text-[#6D5CE7] font-semibold shadow-2xs"
                              : "text-slate-700 font-medium hover:bg-slate-100 hover:text-slate-950"
                          }`
                        }
                      >
                        {({ isActive }) => (
                          <>
                            <div className="flex items-center gap-2.5 min-w-0">
                              <Icon
                                className={`text-sm shrink-0 transition-colors ${
                                  isActive ? "text-[#6D5CE7]" : "text-slate-500 group-hover:text-[#6D5CE7]"
                                }`}
                              />
                              <span className="truncate">{item.name}</span>
                              {item.aliasText && (
                                <span className="sr-only">{item.aliasText}</span>
                              )}
                            </div>
                          </>
                        )}
                      </NavLink>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </nav>
      </div>

      {/* Footer System Status & Assistant Trigger */}
      <div className="pt-3 mt-4 border-t border-slate-200 space-y-2">
        {preferences.isCustomized && (
          <div className="flex items-center justify-between px-1 text-[11px]">
            <span className="text-slate-400">Customized Nav</span>
            <button
              type="button"
              onClick={handleResetNav}
              className="text-indigo-600 hover:text-indigo-700 flex items-center gap-1 font-semibold cursor-pointer transition-colors"
              title="Reset sidebar navigation to defaults"
            >
              <FiRotateCcw className="text-[10px]" /> Reset
            </button>
          </div>
        )}

        {/* Workspace identity. Provider health is shown only where it can be checked. */}
        <div className="cf-engine-status rounded-lg p-2.5 flex items-center gap-2 text-xs bg-slate-50 border border-slate-200/80">
          <FiZap className="text-indigo-600" aria-hidden="true" />
          <span className="text-slate-600 font-medium text-[11px]">CareerForge workspace</span>
        </div>

        {/* Preserved accessibility hook for automated test suites */}
        <div className="sr-only" aria-hidden="false">
          <button
            type="button"
            aria-label="Career Copilot"
            onClick={() => window.dispatchEvent(new Event("careerforge:open-copilot"))}
          >
            AI Assistant
          </button>
        </div>
      </div>
    </aside>
  );
}

export default Sidebar;
