import type { ComponentPropsWithRef, ReactNode } from "react";

const baseFieldSurface =
  "rounded-lg border border-[#cfd6d2] bg-[#fafbfa] py-1.5 text-sm text-[#15221c] placeholder:text-[#5b6b63] transition-colors focus:border-[#177a52] focus:outline-none focus:ring-2 focus:ring-[#177a52]/20 disabled:cursor-not-allowed disabled:bg-[#eef1ef] disabled:text-[#5b6b63]";

function widthFallback(className: string): string {
  return /(^|\s)(sm:|md:|lg:|xl:)?w-/.test(className) ? "" : "w-full";
}

export function Input({
  className = "",
  ...props
}: ComponentPropsWithRef<"input">) {
  return (
    <input
      className={`h-9 px-3 ${widthFallback(className)} ${baseFieldSurface} ${className}`}
      {...props}
    />
  );
}

export function Select({
  className = "",
  children,
  ...props
}: ComponentPropsWithRef<"select">) {
  return (
    <select
      className={`h-9 cursor-pointer appearance-none truncate pl-3 pr-9 ${widthFallback(className)} ${baseFieldSurface} ${className}`}
      {...props}
    >
      {children}
    </select>
  );
}

export function Textarea({
  className = "",
  rows = 3,
  ...props
}: ComponentPropsWithRef<"textarea">) {
  return (
    <textarea
      rows={rows}
      className={`px-3 ${widthFallback(className)} ${baseFieldSurface} ${className}`}
      {...props}
    />
  );
}

export function Checkbox({
  label,
  className = "",
  ...props
}: ComponentPropsWithRef<"input"> & { label: string }) {
  return (
    <label
      className={`inline-flex cursor-pointer items-center gap-2 text-sm text-[#3f4f47] select-none ${className}`}
    >
      <input
        type="checkbox"
        className="h-4 w-4 rounded border-[#cfd6d2] text-[#177a52] focus:ring-[#177a52]"
        {...props}
      />
      <span>{label}</span>
    </label>
  );
}

export function Field({
  label,
  htmlFor,
  required,
  hint,
  error,
  children,
  className = "",
}: {
  label: string;
  htmlFor?: string;
  required?: boolean;
  hint?: string;
  error?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={`space-y-1 ${className}`}>
      <label
        htmlFor={htmlFor}
        className="block text-xs font-semibold text-[#3f4f47]"
      >
        {label}
        {required && <span className="ml-0.5 text-rose-600">*</span>}
      </label>
      {children}
      {error ? (
        <p role="alert" className="text-xs font-medium text-rose-600">
          {error}
        </p>
      ) : hint ? (
        <p className="text-[11px] text-[#5b6b63]">{hint}</p>
      ) : null}
    </div>
  );
}
