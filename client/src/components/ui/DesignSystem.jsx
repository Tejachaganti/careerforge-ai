import { forwardRef } from "react"

const cx = (...classes) => classes.filter(Boolean).join(" ")

/**
 * Button Primitive
 */
export function Button({
  className = "",
  variant = "primary",
  size = "md",
  icon: Icon,
  children,
  ...props
}) {
  const sizeClasses = {
    xs: "px-2.5 py-1 text-xs font-semibold rounded-lg gap-1",
    sm: "px-3 py-1.5 text-xs font-semibold rounded-lg gap-1.5",
    md: "px-4 py-2 text-sm font-semibold rounded-xl gap-2",
    lg: "px-5 py-2.5 text-base font-bold rounded-xl gap-2.5",
  }

  const variantClasses = {
    primary:
      "bg-slate-950 text-white hover:bg-indigo-950 shadow-lg shadow-slate-950/15 hover:shadow-xl hover:shadow-indigo-950/20 active:scale-[0.99] border border-slate-950",
    gradient:
      "bg-gradient-to-r from-indigo-600 via-violet-600 to-fuchsia-600 text-white shadow-lg shadow-indigo-500/20 hover:shadow-xl hover:shadow-indigo-500/30 hover:from-indigo-500 hover:to-violet-500 active:scale-[0.99]",
    secondary:
      "bg-white text-slate-800 border border-slate-200 hover:bg-slate-50 hover:border-slate-300 shadow-xs",
    outline:
      "border border-slate-200 text-slate-700 hover:border-slate-300 hover:bg-slate-50 bg-transparent",
    ghost:
      "text-slate-600 hover:text-slate-900 hover:bg-slate-100 bg-transparent",
    danger:
      "bg-rose-600 text-white hover:bg-rose-700 shadow-xs",
    success:
      "bg-emerald-600 text-white hover:bg-emerald-700 shadow-xs",
  }

  return (
    <button
      className={cx(
        "inline-flex items-center justify-center transition-all duration-150 disabled:opacity-50 disabled:cursor-not-allowed disabled:pointer-events-none cursor-pointer select-none",
        sizeClasses[size] || sizeClasses.md,
        variantClasses[variant] || variantClasses.primary,
        className
      )}
      {...props}
    >
      {Icon && <Icon className="text-current shrink-0 text-sm" />}
      {children}
    </button>
  )
}

/**
 * Card Primitive
 */
export function Card({
  className = "",
  variant = "default",
  children,
  ...props
}) {
  const variantClasses = {
    default:
      "bg-white border border-slate-200/80 rounded-2xl shadow-xs hover:border-slate-300 transition-colors",
    glass:
      "bg-white/95 backdrop-blur-md border border-slate-200/70 rounded-2xl shadow-xs",
    gradient:
      "bg-[#0B0F19] text-white border border-slate-800 rounded-2xl shadow-md",
    interactive:
      "bg-white border border-slate-200/80 rounded-2xl shadow-xs hover:border-indigo-300 hover:shadow-md hover:-translate-y-0.5 transition-all cursor-pointer",
    subtle:
      "bg-slate-50/70 border border-slate-200/60 rounded-2xl",
  }

  return (
    <div
      className={cx(
        "p-5 md:p-6",
        variantClasses[variant] || variantClasses.default,
        className
      )}
      {...props}
    >
      {children}
    </div>
  )
}

/**
 * Dark Card Primitive — for Dashboard & Analytics cards
 */
export function DarkCard({
  className = "",
  children,
  ...props
}) {
  return (
    <div
      className={cx(
        "bg-[#131a2a] border border-slate-800 rounded-2xl shadow-md text-white p-5 md:p-6",
        className
      )}
      {...props}
    >
      {children}
    </div>
  )
}

/**
 * Page Header Primitive
 */
export function PageHeader({
  eyebrow,
  title,
  description,
  actions,
  badge,
  badgeTone = "indigo",
  className = "",
}) {
  return (
    <div
      className={cx(
        "flex flex-col md:flex-row md:items-center justify-between gap-4 pb-6 border-b border-slate-200/80",
        className
      )}
    >
      <div className="space-y-1">
        {eyebrow && (
          <p className="text-xs font-black uppercase tracking-wider text-indigo-600">
            {eyebrow}
          </p>
        )}
        <div className="flex items-center gap-3 flex-wrap">
          <h1 className="text-2xl md:text-3xl font-black tracking-tight text-slate-900">
            {title}
          </h1>
          {badge && <Badge tone={badgeTone}>{badge}</Badge>}
        </div>
        {description && (
          <p className="text-sm text-slate-500 max-w-3xl leading-relaxed">
            {description}
          </p>
        )}
      </div>

      {actions && (
        <div className="flex items-center gap-2.5 shrink-0 self-start md:self-auto">
          {actions}
        </div>
      )}
    </div>
  )
}

/**
 * Section Header Primitive
 */
export function SectionHeader({
  eyebrow,
  title,
  description,
  action,
  className = "",
}) {
  return (
    <div
      className={cx(
        "flex flex-col sm:flex-row sm:items-end justify-between gap-3 mb-4",
        className
      )}
    >
      <div className="space-y-0.5">
        {eyebrow && (
          <span className="text-[11px] font-black uppercase tracking-wider text-indigo-600 block">
            {eyebrow}
          </span>
        )}
        <h2 className="text-lg md:text-xl font-bold tracking-tight text-slate-900">
          {title}
        </h2>
        {description && (
          <p className="text-xs text-slate-500 max-w-2xl leading-relaxed">
            {description}
          </p>
        )}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  )
}

/**
 * Badge Primitive
 */
export function Badge({
  className = "",
  tone = "slate",
  size = "sm",
  children,
  ...props
}) {
  const toneClasses = {
    slate: "bg-slate-100 text-slate-700 border-slate-200/80",
    indigo: "bg-indigo-50 text-indigo-700 border-indigo-200/70",
    blue: "bg-blue-50 text-blue-700 border-blue-200/70",
    purple: "bg-purple-50 text-purple-700 border-purple-200/70",
    emerald: "bg-emerald-50 text-emerald-700 border-emerald-200/70",
    amber: "bg-amber-50 text-amber-800 border-amber-200/70",
    rose: "bg-rose-50 text-rose-700 border-rose-200/70",
  }

  const sizeClasses = {
    xs: "px-1.5 py-0.5 text-[10px] font-bold rounded-md",
    sm: "px-2.5 py-0.5 text-xs font-semibold rounded-lg",
    md: "px-3 py-1 text-xs font-bold rounded-lg",
  }

  return (
    <span
      className={cx(
        "inline-flex items-center gap-1 border font-medium",
        toneClasses[tone] || toneClasses.slate,
        sizeClasses[size] || sizeClasses.sm,
        className
      )}
      {...props}
    >
      {children}
    </span>
  )
}

/**
 * Skill Chip Primitive
 */
export function SkillChip({
  skill,
  tone = "current",
  onRemove,
  size = "md",
  className = "",
}) {
  const toneClasses = {
    current: "bg-emerald-50 text-emerald-700 border-emerald-200/80",
    emerald: "bg-emerald-50 text-emerald-700 border-emerald-200/80",
    required: "bg-blue-50 text-blue-700 border-blue-200/80",
    blue: "bg-blue-50 text-blue-700 border-blue-200/80",
    missing: "bg-rose-50 text-rose-700 border-rose-200/80",
    amber: "bg-amber-50 text-amber-800 border-amber-200/80",
    rose: "bg-rose-50 text-rose-700 border-rose-200/80",
    neutral: "bg-slate-100 text-slate-700 border-slate-200",
  }

  const sizeClasses = {
    sm: "px-2.5 py-0.5 text-xs",
    md: "px-3 py-1 text-xs",
    lg: "px-3.5 py-1.5 text-sm",
  }

  return (
    <span
      className={cx(
        "inline-flex items-center gap-1.5 rounded-full font-semibold border transition-colors",
        toneClasses[tone] || toneClasses.neutral,
        sizeClasses[size] || sizeClasses.md,
        className
      )}
    >
      <span>{skill}</span>
      {onRemove && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation()
            onRemove(skill)
          }}
          className="hover:opacity-75 rounded-full p-0.5 cursor-pointer ml-0.5 text-xs leading-none"
          aria-label={`Remove ${skill}`}
        >
          ✕
        </button>
      )}
    </span>
  )
}

/**
 * Stat Card Primitive — matching reference screenshots with colored icon container & progress bar
 */
export function StatCard({
  icon: Icon,
  color = "blue",
  title,
  value,
  subtitle,
  progress = null,
  badgeText,
  badgeTone = "indigo",
  onClick,
  dark = false,
  className = "",
}) {
  const colorMap = {
    blue: {
      iconBg: "bg-blue-600 text-white",
      bar: "bg-blue-600",
      pill: "bg-blue-50 text-blue-700 border-blue-200",
    },
    emerald: {
      iconBg: "bg-emerald-500 text-white",
      bar: "bg-emerald-500",
      pill: "bg-emerald-50 text-emerald-700 border-emerald-200",
    },
    green: {
      iconBg: "bg-emerald-500 text-white",
      bar: "bg-emerald-500",
      pill: "bg-emerald-50 text-emerald-700 border-emerald-200",
    },
    purple: {
      iconBg: "bg-purple-600 text-white",
      bar: "bg-purple-600",
      pill: "bg-purple-50 text-purple-700 border-purple-200",
    },
    amber: {
      iconBg: "bg-amber-500 text-white",
      bar: "bg-amber-500",
      pill: "bg-amber-50 text-amber-800 border-amber-200",
    },
    orange: {
      iconBg: "bg-amber-500 text-white",
      bar: "bg-amber-500",
      pill: "bg-amber-50 text-amber-800 border-amber-200",
    },
    rose: {
      iconBg: "bg-rose-500 text-white",
      bar: "bg-rose-500",
      pill: "bg-rose-50 text-rose-800 border-rose-200",
    },
    indigo: {
      iconBg: "bg-indigo-600 text-white",
      bar: "bg-indigo-600",
      pill: "bg-indigo-50 text-indigo-700 border-indigo-200",
    },
    slate: {
      iconBg: "bg-slate-800 text-white",
      bar: "bg-slate-600",
      pill: "bg-slate-100 text-slate-700 border-slate-200",
    },
  }

  const theme = colorMap[color] || colorMap.blue

  const CardWrapper = dark ? DarkCard : Card

  return (
    <CardWrapper
      variant={onClick ? "interactive" : "default"}
      onClick={onClick}
      className={cx(
        "flex flex-col justify-between p-5 space-y-3",
        dark && "hover:border-slate-700 transition-colors",
        className
      )}
    >
      <div className="flex items-start justify-between gap-3">
        {Icon && (
          <div className={cx("flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-base shadow-xs", theme.iconBg)}>
            <Icon />
          </div>
        )}
        {badgeText && (
          <Badge tone={badgeTone} size="xs">
            {badgeText}
          </Badge>
        )}
      </div>

      <div className="space-y-0.5 pt-1">
        <div className={cx("text-2xl md:text-3xl font-black tracking-tight", dark ? "text-white" : "text-slate-900")}>
          {value}
        </div>
        <p className={cx("text-xs font-semibold", dark ? "text-slate-400" : "text-slate-500")}>
          {title}
        </p>
      </div>

      {progress !== null && (
        <div className={cx("w-full h-1.5 rounded-full overflow-hidden", dark ? "bg-slate-800" : "bg-slate-100")}>
          <div
            className={cx("h-full rounded-full transition-all duration-500", theme.bar)}
            style={{ width: `${Math.min(100, Math.max(0, progress))}%` }}
          />
        </div>
      )}

      {subtitle && (
        <div className={cx("text-[11px] font-medium pt-1 truncate", dark ? "text-slate-500" : "text-slate-400")}>
          {subtitle}
        </div>
      )}
    </CardWrapper>
  )
}

/**
 * Tabs Primitive
 */
export function Tabs({
  tabs = [],
  activeTab,
  onChange,
  variant = "pills",
  className = "",
}) {
  if (variant === "underline") {
    return (
      <div className={cx("flex items-center gap-6 border-b border-slate-200 overflow-x-auto", className)}>
        {tabs.map((tab) => {
          const isActive = tab.id === activeTab
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onChange(tab.id)}
              className={cx(
                "pb-3 text-sm font-semibold transition-all relative cursor-pointer shrink-0",
                isActive
                  ? "text-indigo-600 font-bold"
                  : "text-slate-500 hover:text-slate-800"
              )}
            >
              <span className="flex items-center gap-2">
                {tab.icon && <tab.icon className="text-base shrink-0" />}
                {tab.label}
                {tab.count !== undefined && (
                  <span className={cx("text-xs px-2 py-0.5 rounded-full font-bold", isActive ? "bg-indigo-100 text-indigo-700" : "bg-slate-100 text-slate-600")}>
                    {tab.count}
                  </span>
                )}
              </span>
              {isActive && (
                <span className="absolute bottom-0 left-0 right-0 h-0.5 bg-gradient-to-r from-blue-600 to-indigo-600 rounded-full" />
              )}
            </button>
          )
        })}
      </div>
    )
  }

  return (
    <div className={cx("flex items-center gap-1.5 p-1 bg-slate-100 rounded-xl max-w-fit overflow-x-auto", className)}>
      {tabs.map((tab) => {
        const isActive = tab.id === activeTab
        return (
          <button
            key={tab.id}
            type="button"
            onClick={() => onChange(tab.id)}
            className={cx(
              "px-3.5 py-1.5 text-xs font-bold rounded-lg transition-all flex items-center gap-2 cursor-pointer shrink-0",
              isActive
                ? "bg-white text-slate-900 shadow-xs"
                : "text-slate-500 hover:text-slate-800"
            )}
          >
            {tab.icon && <tab.icon className="text-sm shrink-0" />}
            {tab.label}
            {tab.count !== undefined && (
              <span className={cx("text-[10px] px-1.5 py-0.2 rounded-full font-bold", isActive ? "bg-slate-100 text-slate-700" : "bg-slate-200/80 text-slate-500")}>
                {tab.count}
              </span>
            )}
          </button>
        )
      })}
    </div>
  )
}

/**
 * Progress Bar Primitive
 */
export function ProgressBar({
  value = 0,
  max = 100,
  color = "indigo",
  size = "md",
  showLabel = false,
  className = "",
}) {
  const percentage = Math.min(100, Math.max(0, Math.round((value / max) * 100)))

  const colorClasses = {
    indigo: "bg-indigo-600",
    emerald: "bg-emerald-600",
    amber: "bg-amber-500",
    rose: "bg-rose-500",
    purple: "bg-purple-600",
    blue: "bg-blue-600",
  }

  const sizeClasses = {
    xs: "h-1",
    sm: "h-1.5",
    md: "h-2.5",
    lg: "h-3.5",
  }

  return (
    <div className={cx("w-full space-y-1", className)}>
      {showLabel && (
        <div className="flex justify-between text-xs font-semibold text-slate-600">
          <span>Progress</span>
          <span>{percentage}%</span>
        </div>
      )}
      <div
        className={cx(
          "w-full rounded-full bg-slate-100 overflow-hidden",
          sizeClasses[size] || sizeClasses.md
        )}
      >
        <div
          className={cx(
            "h-full rounded-full transition-all duration-300",
            colorClasses[color] || colorClasses.indigo
          )}
          style={{ width: `${percentage}%` }}
        />
      </div>
    </div>
  )
}

/**
 * Progress Ring Primitive
 */
export function ProgressRing({
  value = 0,
  max = 100,
  size = 90,
  strokeWidth = 8,
  color = "indigo",
  label,
  showValue = true,
  className = "",
  children,
}) {
  const percentage = Math.min(100, Math.max(0, Math.round((value / max) * 100)))
  const radius = (size - strokeWidth) / 2
  const circumference = radius * 2 * Math.PI
  const strokeDashoffset = circumference - (percentage / 100) * circumference

  const strokeColors = {
    indigo: "#4f46e5",
    emerald: "#059669",
    amber: "#d97706",
    rose: "#e11d48",
    purple: "#7c3aed",
    blue: "#2563eb",
  }

  return (
    <div className={cx("relative inline-flex items-center justify-center", className)}>
      <svg width={size} height={size} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke="#f1f5f9"
          strokeWidth={strokeWidth}
          fill="transparent"
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke={strokeColors[color] || strokeColors.indigo}
          strokeWidth={strokeWidth}
          strokeDasharray={circumference}
          strokeDashoffset={strokeDashoffset}
          strokeLinecap="round"
          fill="transparent"
          className="transition-all duration-500 ease-out"
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
        {children ? (
          children
        ) : showValue ? (
          <>
            <span className="text-xl font-black text-slate-900 tracking-tight">
              {percentage}%
            </span>
            {label && <span className="text-[10px] font-bold text-slate-500">{label}</span>}
          </>
        ) : null}
      </div>
    </div>
  )
}

/**
 * Career Lifecycle Stepper
 */
export function StageStepper({
  stages = [
    { key: "assess", label: "Assess" },
    { key: "plan", label: "Plan" },
    { key: "learn", label: "Learn" },
    { key: "practice", label: "Practice" },
    { key: "prove", label: "Prove" },
    { key: "apply", label: "Apply" },
    { key: "improve", label: "Improve" },
  ],
  currentStage = "learn",
  className = "",
}) {
  const currentIndex = stages.findIndex((s) => s.key === currentStage)

  return (
    <div className={cx("w-full overflow-x-auto py-2", className)}>
      <div className="flex items-center min-w-[580px] justify-between">
        {stages.map((stage, idx) => {
          const isDone = idx < currentIndex
          const isCurrent = idx === currentIndex

          return (
            <div key={stage.key} className="flex items-center flex-1 last:flex-initial">
              <div className="flex flex-col items-center gap-1.5">
                <div
                  className={cx(
                    "flex h-7 w-7 items-center justify-center rounded-full text-xs font-bold transition-all",
                    isCurrent
                      ? "bg-indigo-600 text-white ring-4 ring-indigo-100 shadow-sm"
                      : isDone
                      ? "bg-slate-900 text-white"
                      : "bg-slate-100 text-slate-400"
                  )}
                >
                  {isDone ? "✓" : idx + 1}
                </div>
                <span
                  className={cx(
                    "text-[11px] font-bold uppercase tracking-wider",
                    isCurrent
                      ? "text-indigo-600 font-black"
                      : isDone
                      ? "text-slate-800"
                      : "text-slate-400"
                  )}
                >
                  {stage.label}
                </span>
              </div>

              {idx < stages.length - 1 && (
                <div
                  className={cx(
                    "h-0.5 flex-1 mx-2 transition-all",
                    idx < currentIndex ? "bg-slate-900" : "bg-slate-200"
                  )}
                />
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}

/**
 * Empty State Primitive
 */
export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
  className = "",
}) {
  return (
    <div
      className={cx(
        "rounded-2xl border border-dashed border-slate-300 p-8 text-center bg-slate-50/50 flex flex-col items-center justify-center space-y-3",
        className
      )}
    >
      {Icon && (
        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white border border-slate-200 text-slate-500 text-xl shadow-xs">
          <Icon />
        </div>
      )}
      <div className="space-y-1 max-w-sm">
        <h4 className="text-sm font-bold text-slate-900">{title}</h4>
        {description && (
          <p className="text-xs text-slate-500 leading-relaxed">{description}</p>
        )}
      </div>
      {action && <div className="pt-2">{action}</div>}
    </div>
  )
}

/**
 * Alert Primitive
 */
export function Alert({
  tone = "indigo",
  title,
  message,
  action,
  children,
  className = "",
}) {
  const toneClasses = {
    indigo: "bg-indigo-50/80 border-indigo-200 text-indigo-900",
    emerald: "bg-emerald-50/80 border-emerald-200 text-emerald-900",
    amber: "bg-amber-50/80 border-amber-200 text-amber-900",
    rose: "bg-rose-50/80 border-rose-200 text-rose-900",
  }

  return (
    <div
      className={cx(
        "rounded-2xl border p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs leading-relaxed",
        toneClasses[tone] || toneClasses.indigo,
        className
      )}
    >
      {children ? (
        children
      ) : (
        <>
          <div className="space-y-0.5">
            {title && <span className="font-bold block">{title}</span>}
            {message && <p>{message}</p>}
          </div>
          {action && <div className="shrink-0">{action}</div>}
        </>
      )}
    </div>
  )
}

/**
 * Skeleton Loader Primitive
 */
export function Skeleton({ className = "" }) {
  return (
    <div
      className={cx(
        "animate-pulse rounded-xl bg-slate-200/80",
        className
      )}
    />
  )
}

/**
 * Input Primitive
 */
export const Input = forwardRef(function Input(
  { className = "", icon: Icon, error, ...props },
  ref
) {
  return (
    <div className="w-full">
      <div className="relative flex items-center">
        {Icon && (
          <Icon className="absolute left-3.5 text-slate-400 text-base pointer-events-none" />
        )}
        <input
          ref={ref}
          className={cx(
            "w-full rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 outline-none transition focus:border-indigo-500 focus:ring-3 focus:ring-indigo-100 disabled:bg-slate-50 disabled:text-slate-400",
            Icon ? "pl-10" : "pl-4",
            error && "border-rose-400 focus:border-rose-500 focus:ring-rose-100",
            className
          )}
          {...props}
        />
      </div>
      {error && <p className="mt-1.5 text-xs text-rose-600">{error}</p>}
    </div>
  )
})

/**
 * Textarea Primitive
 */
export const Textarea = forwardRef(function Textarea(
  { className = "", error, ...props },
  ref
) {
  return (
    <div className="w-full">
      <textarea
        ref={ref}
        className={cx(
          "w-full rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 outline-none transition focus:border-indigo-500 focus:ring-3 focus:ring-indigo-100 resize-y min-h-[100px] disabled:bg-slate-50 disabled:text-slate-400",
          error && "border-rose-400 focus:border-rose-500 focus:ring-rose-100",
          className
        )}
        {...props}
      />
      {error && <p className="mt-1.5 text-xs text-rose-600">{error}</p>}
    </div>
  )
})
