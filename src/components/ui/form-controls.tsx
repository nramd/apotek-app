import type { ComponentPropsWithRef, ReactNode } from "react";

const baseFieldSurface =
  "rounded-[10px] border border-border-strong bg-surface py-1.5 text-[13px] text-foreground placeholder:text-quiet transition-colors focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/15 disabled:cursor-not-allowed disabled:bg-muted disabled:text-quiet";

function widthFallback(className: string): string {
  return /(^|\s)(sm:|md:|lg:|xl:)?w-/.test(className) ? "" : "w-full";
}

export function Input({
  className = "",
  ...props
}: ComponentPropsWithRef<"input">) {
  return (
    <input
      className={`h-9.5 px-3 ${widthFallback(className)} ${baseFieldSurface} ${className}`}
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
      className={`h-9.5 cursor-pointer appearance-none truncate pl-3 pr-9 ${widthFallback(className)} ${baseFieldSurface} ${className}`}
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
      className={`inline-flex cursor-pointer items-center gap-2 text-[13px] text-foreground-secondary select-none ${className}`}
    >
      <input
        type="checkbox"
        className="h-4 w-4 rounded border-border-strong text-primary accent-primary focus:ring-primary"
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
    <div className={`space-y-1.5 ${className}`}>
      <label
        htmlFor={htmlFor}
        className="block text-xs font-semibold text-foreground-secondary"
      >
        {label}
        {required && <span className="ml-0.5 text-status-danger">*</span>}
      </label>
      {children}
      {error ? (
        <p role="alert" className="text-xs font-medium text-status-danger">
          {error}
        </p>
      ) : hint ? (
        <p className="text-[11px] text-quiet">{hint}</p>
      ) : null}
    </div>
  );
}
