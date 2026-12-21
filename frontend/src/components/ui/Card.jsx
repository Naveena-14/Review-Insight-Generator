import clsx from "clsx";

export function Card({ className, hover = false, children, ...props }) {
  return (
    <div
      className={clsx(
        "rounded-2xl border bg-surface shadow-card transition-all duration-200",
        hover && "hover:shadow-card-hover hover:border-accent/40",
        className
      )}
      {...props}
    >
      {children}
    </div>
  );
}

export function CardHeader({ title, subtitle, action, className }) {
  return (
    <div className={clsx("flex items-start justify-between gap-4 px-5 pt-5 pb-3", className)}>
      <div className="min-w-0">
        <h3 className="text-sm font-semibold text-fg tracking-tight">{title}</h3>
        {subtitle && <p className="text-xs text-fg-subtle mt-0.5 leading-relaxed">{subtitle}</p>}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}

export function CardBody({ className, children }) {
  return <div className={clsx("px-5 pb-5", className)}>{children}</div>;
}
