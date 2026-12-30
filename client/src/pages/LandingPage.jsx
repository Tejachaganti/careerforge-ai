import { useState } from "react";
import { Link } from "react-router-dom";
import {
  FiArrowRight,
  FiBarChart2,
  FiBookOpen,
  FiBriefcase,
  FiCheck,
  FiCheckSquare,
  FiCompass,
  FiFileText,
  FiMenu,
  FiMic,
  FiTarget,
  FiX,
} from "react-icons/fi";

const careerLoopStages = [
  { step: "01", name: "Analyze Resume & ATS" },
  { step: "02", name: "Audit Skill Gaps" },
  { step: "03", name: "Follow AI Roadmap" },
  { step: "04", name: "Study & Practice" },
  { step: "05", name: "Match Official Roles" },
  { step: "06", name: "Track Applications" },
];

const platformCapabilities = [
  {
    icon: FiFileText,
    title: "Resume Analyzer",
    summary: "Section-by-section structure checks, extracted technical skills, and actionable improvement notes from your uploaded PDF or DOCX resume.",
    route: "/resume-analyzer",
  },
  {
    icon: FiCheckSquare,
    title: "ATS Score Checker",
    summary: "Automated ATS scoring covering section completeness, measurable bullet points, and target-role keyword coverage without invented metrics.",
    route: "/resume-analyzer",
  },
  {
    icon: FiTarget,
    title: "Job Match Analyzer",
    summary: "Four-factor scoring across skills, experience level, role alignment, and location compatibility before you spend time applying.",
    route: "/opportunities?view=matches",
  },
  {
    icon: FiBarChart2,
    title: "Skill Gap Analysis",
    summary: "Compares verified skills from your resume, GitHub, and completed assessments against role requirements to highlight priority gaps.",
    route: "/skill-gap",
  },
  {
    icon: FiCompass,
    title: "AI Career Roadmap",
    summary: "Structured learning milestones, recommended skill sequences, and trackable progress tied directly to your target career goal.",
    route: "/career-roadmap",
  },
  {
    icon: FiMic,
    title: "Interview Preparation",
    summary: "Role-calibrated mock interviews with text and voice input, rubric-based STAR feedback, and weak-area follow-ups.",
    route: "/interview-prep",
  },
  {
    icon: FiBriefcase,
    title: "Job Tracking and Analytics",
    summary: "Official ATS vacancy discovery, saved-pipeline tracking, human-approved application drafts, and dashboard readiness telemetry.",
    route: "/opportunities?view=applications",
  },
  {
    icon: FiBookOpen,
    title: "Learning Hub",
    summary: "Conversational AI study studio, digital resource library, adaptive practice tests, coding workspace, and YouTube transcript tutoring.",
    route: "/learning",
  },
];

function ProductPreview() {
  return (
    <div className="cf-product-preview-frame">
      <div className="cf-preview-header-bar">
        <div className="cf-preview-dots" aria-hidden="true">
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
            <p className="text-xs font-semibold text-slate-700 mt-1">Aligned with target role</p>
          </div>
          <div className="text-right space-y-1">
            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
              Evidence Backed
            </span>
            <p className="text-[11px] text-slate-500">Resume &amp; Skills synced</p>
          </div>
        </div>

        <div className="cf-preview-action-card">
          <span className="text-[10px] font-bold text-indigo-700 uppercase tracking-wider">
            NEXT BEST ACTION
          </span>
          <strong>Review ATS keyword gaps before applying</strong>
          <p>Verify role eligibility, practice weak topics in Learning Hub, and confirm fit before submitting.</p>
        </div>

        <div className="grid grid-cols-3 gap-2 text-center text-xs">
          <div className="p-2.5 rounded-xl border border-slate-200 bg-slate-50">
            <span className="text-slate-500 block text-[10px]">Official ATS</span>
            <strong className="text-slate-900 text-sm font-bold">Verified Links</strong>
          </div>
          <div className="p-2.5 rounded-xl border border-slate-200 bg-slate-50">
            <span className="text-slate-500 block text-[10px]">Skill Practice</span>
            <strong className="text-slate-900 text-sm font-bold">Adaptive AI</strong>
          </div>
          <div className="p-2.5 rounded-xl border border-slate-200 bg-slate-50">
            <span className="text-slate-500 block text-[10px]">ATS Check</span>
            <strong className="text-slate-900 text-sm font-bold">85% Sample</strong>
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
      <nav className="cf-landing-nav" aria-label="Primary Navigation">
        <Link to="/" className="cf-wordmark">
          <span className="cf-brand-mark">C</span>
          <span>
            CareerForge<span className="cf-brand-suffix">.ai</span>
          </span>
        </Link>

        <div className={`cf-landing-links${menuOpen ? " is-open" : ""}`}>
          <a href="#capabilities" onClick={() => setMenuOpen(false)}>Capabilities</a>
          <a href="#workflow" onClick={() => setMenuOpen(false)}>Career Loop</a>
          <a href="#preview" onClick={() => setMenuOpen(false)}>Dashboard Preview</a>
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
          type="button"
          className="cf-landing-menu-button"
          onClick={() => setMenuOpen((prev) => !prev)}
          aria-label="Toggle navigation menu"
          aria-expanded={menuOpen}
        >
          {menuOpen ? <FiX /> : <FiMenu />}
        </button>
      </nav>

      {/* Hero Section */}
      <section className="cf-landing-hero">
        <div className="cf-hero-copy">
          <div className="cf-eyebrow">
            <span className="cf-eyebrow-dot" />
            CAREERFORGE AI PLATFORM
          </div>

          <h1>
            Your AI Career
            <br />
            <span>Operating System</span>
          </h1>

          <p>
            Analyze your resume and ATS readiness, identify real skill gaps, follow a structured AI
            career roadmap, practice interviews, and match against verified official job listings in
            one unified workspace.
          </p>

          <div className="cf-hero-actions">
            <Link to="/signup" className="cf-landing-cta">
              Start Free Workspace <FiArrowRight />
            </Link>
            <Link to="/login" className="cf-hero-secondary">
              Sign in to Existing Account
            </Link>
          </div>

          <div className="cf-hero-assurance">
            <span>
              <FiCheck /> ATS &amp; Resume diagnostics
            </span>
            <span>
              <FiCheck /> Verified official job discovery
            </span>
            <span>
              <FiCheck /> Human-approved applications only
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
          <span className="cf-eyebrow">CONTINUOUS WORKFLOW</span>
          <h2>One Closed-Loop Career System</h2>
          <p>Every stage feeds verifiable evidence into your next move without disjointed spreadsheets.</p>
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
          <span className="cf-eyebrow">CORE CAPABILITIES</span>
          <h2>Everything Built Into Your Workspace</h2>
          <p>Practical AI workflows grounded in your actual resume, assessments, and verified job listings.</p>
        </div>

        <div className="cf-capabilities-grid">
          {platformCapabilities.map((cap) => {
            const Icon = cap.icon;
            return (
              <Link key={cap.title} to={cap.route} className="cf-cap-card block">
                <div className="cf-cap-icon">
                  <Icon />
                </div>
                <h3>{cap.title}</h3>
                <p>{cap.summary}</p>
              </Link>
            );
          })}
        </div>
      </section>

      {/* Bottom CTA Band */}
      <section className="cf-landing-section border-t border-slate-200">
        <div className="cf-cap-card flex flex-col md:flex-row md:items-center md:justify-between gap-6">
          <div className="space-y-1.5 max-w-xl">
            <span className="cf-eyebrow">READY TO BEGIN</span>
            <h2 className="text-2xl font-extrabold tracking-tight m-0">
              Build your evidence-backed career workflow today
            </h2>
            <p className="m-0 text-sm">
              Create your workspace to run ATS checks, practice adaptive technical drills, and track
              verified employer openings.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <Link to="/login" className="cf-hero-secondary">
              Log in
            </Link>
            <Link to="/signup" className="cf-landing-cta">
              Create Free Account <FiArrowRight />
            </Link>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="cf-landing-footer">
        <div className="max-w-[1360px] mx-auto flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <span className="cf-brand-mark">C</span>
            <span className="font-bold">CareerForge.ai</span>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-5 text-xs font-medium">
            <a href="#capabilities" className="hover:underline">Capabilities</a>
            <a href="#workflow" className="hover:underline">Workflow</a>
            <a href="#preview" className="hover:underline">Dashboard Preview</a>
            <Link to="/login" className="hover:underline">Sign In</Link>
            <Link to="/signup" className="hover:underline">Sign Up</Link>
          </div>
          <p className="m-0">© {new Date().getFullYear()} CareerForge AI. All rights reserved.</p>
        </div>
      </footer>
    </main>
  );
}
