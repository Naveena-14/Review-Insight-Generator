import clsx from "clsx";

const VARIANTS = {
  primary:
    "bg-accent text-white dark:text-[#09090F] hover:bg-accent-hover shadow-sm disabled:opacity-50",
  secondary:
    "bg-elevated text-fg border hover:bg-border/60 disabled:opacity-50",
  outline:
    "bg-transparent text-fg border hover:bg-elevated disabled:opacity-50",
  ghost:
    "bg-transparent text-fg-muted hover:bg-elevated hover:text-fg disabled:opacity-50",
  danger:
    "bg-rose-600 text-white hover:bg-rose-700 disabled:opacity-50",
};

const SIZES = {
  sm: "h-8 px-3 text-xs gap-1.5 rounded-lg",
  md: "h-9 px-4 text-sm gap-2 rounded-xl",
  lg: "h-11 px-5 text-sm gap-2 rounded-xl",
  icon: "h-9 w-9 rounded-xl justify-center",
};

export function Button({
  variant = "primary",
  size = "md",
  className,
  type = "button",
  children,
  ...props
}) {
  return (
    <button
      type={type}
      className={clsx(
        "inline-flex items-center justify-center font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-bg disabled:cursor-not-allowed whitespace-nowrap",
        VARIANTS[variant],
        SIZES[size],
        className
      )}
      {...props}
    >
      {children}
    </button>
  );
}
