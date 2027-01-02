const cx = (...classes) => classes.filter(Boolean).join(" ");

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
  };

  const variantClasses = {
    primary:
      "bg-slate-950 text-white hover:bg-blue-900 shadow-sm active:scale-[0.99] border border-slate-950",
    secondary:
      "bg-white text-slate-800 border border-slate-200 hover:bg-slate-50 hover:border-slate-300 shadow-xs",
    outline:
      "border border-slate-200 text-slate-700 hover:border-slate-300 hover:bg-slate-50 bg-transparent",
    ghost:
      "text-slate-600 hover:text-slate-900 hover:bg-slate-100 bg-transparent",
  };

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
  );
}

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
  };

  const sizeClasses = {
    xs: "px-1.5 py-0.5 text-[10px] font-bold rounded-md",
    sm: "px-2.5 py-0.5 text-xs font-semibold rounded-lg",
    md: "px-3 py-1 text-xs font-bold rounded-lg",
  };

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
  );
}

export function ProgressBar({
  value = 0,
  max = 100,
  color = "indigo",
  size = "md",
  showLabel = false,
  className = "",
}) {
  const percentage = Math.min(100, Math.max(0, Math.round((value / max) * 100)));

  const colorClasses = {
    indigo: "bg-indigo-600",
    emerald: "bg-emerald-600",
    amber: "bg-amber-500",
    rose: "bg-rose-500",
    purple: "bg-purple-600",
    blue: "bg-blue-600",
  };

  const sizeClasses = {
    xs: "h-1",
    sm: "h-1.5",
    md: "h-2.5",
    lg: "h-3.5",
  };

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
  );
}

export function Alert({
  tone = "indigo",
  title,
  message,
  action,
  onClose,
  children,
  className = "",
}) {
  const toneClasses = {
    indigo: "bg-indigo-50/80 border-indigo-200 text-indigo-900",
    emerald: "bg-emerald-50/80 border-emerald-200 text-emerald-900",
    amber: "bg-amber-50/80 border-amber-200 text-amber-900",
    rose: "bg-rose-50/80 border-rose-200 text-rose-900",
  };

  return (
    <div
      className={cx(
        "rounded-2xl border p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs leading-relaxed",
        toneClasses[tone] || toneClasses.indigo,
        className
      )}
    >
      <div className="space-y-0.5 flex-1">
        {title && <span className="font-bold block">{title}</span>}
        {children || (message && <p>{message}</p>)}
      </div>
      <div className="flex items-center gap-2 shrink-0">
        {action}
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            className="text-xs font-semibold underline opacity-75 hover:opacity-100 cursor-pointer"
          >
            Dismiss
          </button>
        )}
      </div>
    </div>
  );
}
