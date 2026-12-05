import type { ButtonHTMLAttributes } from "react";

type Variant =
  | "primary"
  | "outline-primary"
  | "cobalt"
  | "secondary"
  | "danger"
  | "ghost";
type Size = "sm" | "md" | "icon";

const VARIANT_CLASSES: Record<Variant, string> = {
  primary:
    "bg-primary text-primary-foreground shadow-[0_1px_2px_rgba(103,61,230,0.2)] hover:bg-primary-hover focus-visible:ring-primary disabled:bg-primary/45",
  "outline-primary":
    "border border-border-strong bg-surface text-primary shadow-[0_1px_2px_rgba(16,18,35,0.03)] hover:border-primary-border hover:bg-primary-soft/60 focus-visible:ring-primary disabled:bg-muted disabled:text-quiet",
  cobalt:
    "bg-slab text-slab-ink hover:bg-slab-elevated focus-visible:ring-primary disabled:bg-slab/45",
  secondary:
    "border border-border-strong bg-surface text-foreground shadow-[0_1px_2px_rgba(16,18,35,0.03)] hover:bg-surface-subtle hover:border-[#c3c7d6] focus-visible:ring-primary disabled:bg-muted disabled:text-quiet",
  danger:
    "bg-status-danger text-white hover:bg-[#b91c1c] focus-visible:ring-status-danger disabled:bg-rose-300",
  ghost:
    "text-foreground-secondary hover:bg-muted hover:text-foreground focus-visible:ring-primary",
};

const SIZE_CLASSES: Record<Size, string> = {
  sm: "h-8 px-3 text-xs",
  md: "h-9.5 px-4 text-[13px]",
  icon: "h-8 w-8 p-0 text-xs",
};

export function Button({
  variant = "primary",
  size = "md",
  className = "",
  type = "button",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: Variant;
  size?: Size;
}) {
  return (
    <button
      type={type}
      className={`inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-[10px] font-semibold transition-all duration-150 active:scale-[0.99] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-1 disabled:cursor-not-allowed ${VARIANT_CLASSES[variant]} ${SIZE_CLASSES[size]} ${className}`}
      {...props}
    />
  );
}
