import type { ButtonHTMLAttributes } from "react";

type Variant = "primary" | "cobalt" | "secondary" | "danger" | "ghost";
type Size = "sm" | "md";

const VARIANT_CLASSES: Record<Variant, string> = {
  primary:
    "bg-primary text-[#fdfcfa] shadow-[0_1px_2px_rgba(30,79,214,0.2)] hover:bg-primary-hover focus-visible:ring-primary disabled:bg-primary/45",
  cobalt:
    "bg-slab text-slab-ink hover:bg-slab-elevated focus-visible:ring-primary disabled:bg-slab/45",
  secondary:
    "border border-border-strong bg-surface text-foreground shadow-[0_1px_1px_rgba(24,25,29,0.03)] hover:bg-surface-subtle hover:border-[#b9b2a4] focus-visible:ring-primary disabled:bg-muted disabled:text-quiet",
  danger:
    "bg-[#be123c] text-[#fdfcfa] hover:bg-[#9f1239] focus-visible:ring-[#be123c] disabled:bg-rose-300",
  ghost:
    "text-foreground-secondary hover:bg-muted hover:text-foreground focus-visible:ring-primary",
};

const SIZE_CLASSES: Record<Size, string> = {
  sm: "h-8 px-2.5 text-xs",
  md: "h-9 px-3.5 text-sm",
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
      className={`inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-[9px] font-semibold transition-all duration-150 active:scale-[0.99] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-1 disabled:cursor-not-allowed ${VARIANT_CLASSES[variant]} ${SIZE_CLASSES[size]} ${className}`}
      {...props}
    />
  );
}
