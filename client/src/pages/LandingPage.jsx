import { useState } from "react";
import { Link } from "react-router-dom";
import {
  FiArrowRight,
  FiBookOpen,
  FiBriefcase,
  FiCheck,
  FiCode,
  FiCpu,
  FiFileText,
  FiMenu,
  FiMic,
  FiX,
  FiZap,
} from "react-icons/fi";

const careerLoopStages = [
  { step: "01", name: "Understand" },
  { step: "02", name: "Find Jobs" },
  { step: "03", name: "Build Skills" },
  { step: "04", name: "Prepare" },
  { step: "05", name: "Apply" },
  { step: "06", name: "Improve" },
];

const majorCapabilities = [
  {
    icon: FiCpu,
    title: "Career Intelligence",
    summary: "Evidence-backed career readiness scoring and personalized next-best-action guidance.",
    route: "/dashboard",
  },
  {
    icon: FiBriefcase,
    title: "Jobs & Opportunities",
    summary: "Evidence-based role matching, saved searches, and application tracking, with live search when configured.",
    route: "/jobs",
  },
  {
    icon: FiBookOpen,
    title: "Learning Hub",
    summary: "Technical lessons, role-based paths, and quizzes across Python, React, SQL, DSA, and Git.",
    route: "/learning",
  },
  {
    icon: FiCode,
    title: "Practice & Coding",
    summary: "Curated assessment tests and in-browser coding practice with execution through a configured sandbox.",
    route: "/practice",
  },
  {
    icon: FiMic,
    title: "Interview Prep",
    summary: "Simulated technical screenings and speech-supported practice with structured STAR feedback.",
    route: "/interview-prep",
  },
  {
    icon: FiFileText,
    title: "Applications",
    summary: "ATS resume analysis, keyword gap detection, and end-to-end application pipeline management.",
    route: "/applications",
  },
  {
    icon: FiZap,
    title: "CareerForge Bot",
    summary: "Grounded career assistance with optional web research, voice input, and workflow actions.",
    route: "/dashboard",
  },
];

function ProductPreview() {
  return (
    <div className="cf-product-preview-frame">
      <div className="cf-preview-header-bar">
        <div className="cf-preview-dots">
          <span />
          <span />
          <span />
        </div>
        <div className="cf-preview-url-pill">Sample dashboard · illustrative metrics</div>
        <div className="w-12" />
      </div>

      <div className="cf-preview-content-grid">
        <div className="cf-preview-readiness-card">
          <div>
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-1">
              CAREER READINESS
            </span>
            <div className="cf-preview-score">82%</div>
            <p className="text-xs font-semibold text-slate-700 mt-1">Ready for target role</p>
          </div>
          <div className="text-right space-y-1">
            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
              Verified Evidence
            </span>
            <p className="text-[11px] text-slate-500">Resume & GitHub synced</p>
          </div>
        </div>

        <div className="cf-preview-action-card">
          <span className="text-[10px] font-bold text-indigo-700 uppercase tracking-wider">
            NEXT BEST ACTION
          </span>
          <strong>Complete your React skill assessment</strong>
          <p>Your target roles require React and your current evidence is incomplete.</p>
        </div>

        <div className="grid grid-cols-3 gap-2 text-center text-xs">
          <div className="p-2.5 rounded-xl border border-slate-200 bg-slate-50">
            <span className="text-slate-500 block text-[10px]">Tracked Roles</span>
            <strong className="text-slate-900 text-sm font-bold">4 Active</strong>
          </div>
          <div className="p-2.5 rounded-xl border border-slate-200 bg-slate-50">
            <span className="text-slate-500 block text-[10px]">Tutorials</span>
            <strong className="text-slate-900 text-sm font-bold">123 Ready</strong>
          </div>
          <div className="p-2.5 rounded-xl border border-slate-200 bg-slate-50">
            <span className="text-slate-500 block text-[10px]">ATS Score</span>
            <strong className="text-slate-900 text-sm font-bold">85% Match</strong>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function LandingPage() {
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <main className="cf-landing">
      {/* Navigation Bar */}
      <nav className="cf-landing-nav">
        <Link to="/" className="cf-wordmark">
          <span className="cf-brand-mark">C</span>
          <span>
            CareerForge<span className="cf-brand-suffix">.ai</span>
          </span>
        </Link>

        <div className={`cf-landing-links${menuOpen ? " is-open" : ""}`}>
          <a href="#capabilities" onClick={() => setMenuOpen(false)}>Capabilities</a>
          <a href="#workflow" onClick={() => setMenuOpen(false)}>Career Loop</a>
          <a href="#preview" onClick={() => setMenuOpen(false)}>Product</a>
          <div className="cf-landing-mobile-auth">
            <Link to="/login" className="cf-auth-link" onClick={() => setMenuOpen(false)}>
              Log in
            </Link>
            <Link to="/signup" className="cf-landing-cta" onClick={() => setMenuOpen(false)}>
              Get Started <FiArrowRight />
            </Link>
          </div>
        </div>

        <div className="cf-landing-auth">
          <Link to="/login" className="cf-auth-link">
            Log in
          </Link>
          <Link to="/signup" className="cf-landing-cta">
            Get Started <FiArrowRight />
          </Link>
        </div>

        <button
          className="cf-landing-menu-button"
          onClick={() => setMenuOpen((prev) => !prev)}
          aria-label="Toggle navigation menu"
        >
          {menuOpen ? <FiX /> : <FiMenu />}
        </button>
      </nav>

      {/* Hero Section */}
      <section className="cf-landing-hero">
        <div className="cf-hero-copy">
          <div className="cf-eyebrow">
            <span className="cf-eyebrow-dot" />
            CAREERFORGE AI
          </div>

          <h1>
            Your AI Career
            <br />
            <span>Operating System</span>
          </h1>

          <p>
            Understand your career.
            <br />
            Find the right opportunities.
            <br />
            Build the skills.
            <br />
            Prepare. Apply. Improve.
          </p>

          <div className="cf-hero-actions">
            <Link to="/signup" className="cf-landing-cta">
              Get Started <FiArrowRight />
            </Link>
            <a className="cf-hero-secondary" href="#capabilities">
              Explore CareerForge
            </a>
          </div>

          <div className="cf-hero-assurance">
            <span>
              <FiCheck /> Evidence-backed career guidance
            </span>
            <span>
              <FiCheck /> Structured technical lessons
            </span>
            <span>
              <FiCheck /> Grounded AI Career Assistant
            </span>
          </div>
        </div>

        <div className="cf-hero-visual" id="preview">
          <ProductPreview />
        </div>
      </section>

      {/* Career Loop Process Section */}
      <section className="cf-landing-section border-t border-slate-200" id="workflow">
        <div className="cf-section-header">
          <span className="cf-eyebrow">CONTINUOUS CYCLE</span>
          <h2>The Career Operating Loop</h2>
          <p>A closed-loop system connecting learning, evidence, preparation, and offers.</p>
        </div>

        <div className="cf-loop-grid">
          {careerLoopStages.map((stage) => (
            <div key={stage.step} className="cf-loop-step">
              <div className="cf-loop-step-num">{stage.step}</div>
              <div className="cf-loop-step-name">{stage.name}</div>
            </div>
          ))}
        </div>
      </section>

      {/* Capabilities Grid */}
      <section className="cf-landing-section border-t border-slate-200" id="capabilities">
        <div className="cf-section-header">
          <span className="cf-eyebrow">COMPREHENSIVE CAPABILITIES</span>
          <h2>One Connected AI Career Platform</h2>
          <p>Everything you need to advance your career without juggling fragmented tools.</p>
        </div>

        <div className="cf-capabilities-grid">
          {majorCapabilities.map((cap) => {
            const Icon = cap.icon;
            return (
              <div key={cap.title} className="cf-cap-card">
                <div className="cf-cap-icon">
                  <Icon />
                </div>
                <h3>{cap.title}</h3>
                <p>{cap.summary}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Footer */}
      <footer className="cf-landing-footer">
        <p>© {new Date().getFullYear()} CareerForge AI. All rights reserved. The AI Career Operating System.</p>
      </footer>
    </main>
  );
}

