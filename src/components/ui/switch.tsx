"use client";

export function Switch({
  checked,
  onCheckedChange,
  disabled = false,
  label,
  "aria-label": ariaLabel,
  size = "md",
  className = "",
}: {
  checked: boolean;
  onCheckedChange: (next: boolean) => void;
  disabled?: boolean;
  label?: string;
  "aria-label"?: string;
  size?: "sm" | "md";
  className?: string;
}) {
  const isSm = size === "sm";

  const button = (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={ariaLabel ?? label}
      disabled={disabled}
      onClick={() => {
        if (!disabled) onCheckedChange(!checked);
      }}
      className={`relative inline-flex shrink-0 cursor-pointer items-center rounded-full p-0.5 transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1 disabled:cursor-not-allowed disabled:opacity-50 ${
        isSm ? "h-[20px] w-[36px]" : "h-[22px] w-[40px]"
      } ${checked ? "bg-primary" : "bg-border-strong"} ${className}`}
    >
      <span
        aria-hidden="true"
        className={`pointer-events-none inline-block rounded-full bg-white shadow-[0_1px_2px_rgba(16,18,35,0.2)] transition-transform duration-150 ${
          isSm ? "h-4 w-4" : "h-[18px] w-[18px]"
        } ${
          checked
            ? isSm
              ? "translate-x-4"
              : "translate-x-[18px]"
            : "translate-x-0"
        }`}
      />
    </button>
  );

  if (!label) return button;

  return (
    <label
      className={`inline-flex items-center gap-2.5 text-[13px] font-medium text-foreground-secondary select-none ${
        disabled ? "cursor-not-allowed opacity-60" : "cursor-pointer"
      }`}
    >
      {button}
      <span>{label}</span>
    </label>
  );
}
