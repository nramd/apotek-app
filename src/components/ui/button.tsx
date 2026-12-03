import type { ButtonHTMLAttributes } from "react";

type Variant = "primary" | "cobalt" | "secondary" | "danger" | "ghost";
type Size = "sm" | "md";

const VARIANT_CLASSES: Record<Variant, string> = {
  primary:
    "bg-[#177a52] text-[#fafbfa] hover:bg-[#126140] focus-visible:ring-[#177a52] disabled:bg-[#177a52]/45",
  cobalt:
    "bg-[#15221c] text-[#fafbfa] hover:bg-[#21342b] focus-visible:ring-[#177a52] disabled:bg-[#15221c]/45",
  secondary:
    "border border-[#cfd6d2] bg-[#fafbfa] text-[#15221c] hover:bg-[#eef1ef] hover:border-[#b9c4be] focus-visible:ring-[#177a52] disabled:bg-[#eef1ef] disabled:text-[#5b6b63]",
  danger:
    "bg-rose-600 text-[#fafbfa] hover:bg-rose-700 focus-visible:ring-rose-500 disabled:bg-rose-300",
  ghost:
    "text-[#3f4f47] hover:bg-[#eef1ef] hover:text-[#15221c] focus-visible:ring-[#177a52]",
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
      className={`inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-lg font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-1 disabled:cursor-not-allowed ${VARIANT_CLASSES[variant]} ${SIZE_CLASSES[size]} ${className}`}
      {...props}
    />
  );
}
