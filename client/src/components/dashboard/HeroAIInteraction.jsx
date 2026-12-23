import { UniversalCommandBar } from "../ai/UniversalCommandBar";

export function HeroAIInteraction({ firstName = "Professional", onCommandExecuted }) {
  // Determine time-of-day greeting
  const hour = new Date().getHours();
  let timeGreeting = "Good morning";
  if (hour >= 12 && hour < 17) {
    timeGreeting = "Good afternoon";
  } else if (hour >= 17) {
    timeGreeting = "Good evening";
  }

  return (
    <div className="text-center py-4 md:py-8 space-y-6">
      {/* Brand & Greeting Header */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-center gap-1.5">
          <span className="text-[10px] font-black uppercase tracking-widest text-indigo-600 bg-indigo-50 border border-indigo-200/60 px-3 py-0.5 rounded-full flex items-center gap-1">
            <span className="text-xs">✦</span> CareerForge AI
          </span>
        </div>

        <p className="text-xs md:text-sm font-semibold text-slate-500">
          {timeGreeting}, {firstName}
        </p>

        <h1 className="text-3xl md:text-4xl lg:text-5xl font-black tracking-tight text-slate-900 leading-tight">
          What are we working on?
        </h1>
      </div>

      {/* Hero Voice / Text Command Surface */}
      <UniversalCommandBar
        hero={true}
        onCommandExecuted={onCommandExecuted}
      />
    </div>
  );
}

export default HeroAIInteraction;

