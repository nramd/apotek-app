"use client";

import { useState } from "react";
import { formatIndonesianNumber, parseDecimalInput } from "@/lib/currency";

type BaseDecimalInputProps = {
  id?: string;
  "aria-label"?: string;
  value: string;
  onChange: (canonicalValue: string) => void;
  dp?: number;
  prefix?: string;
  placeholder?: string;
  disabled?: boolean;
  className?: string;
};

function FormattedNumberInput({
  id,
  "aria-label": ariaLabel,
  value,
  onChange,
  dp = 2,
  prefix,
  placeholder,
  disabled,
  className = "",
}: BaseDecimalInputProps) {
  const [focused, setFocused] = useState(false);
  const [draft, setDraft] = useState("");

  const displayed = focused
    ? draft
    : value !== ""
      ? formatIndonesianNumber(value, dp)
      : "";

  return (
    <div className="relative flex items-center">
      {prefix && (
        <span className="pointer-events-none absolute left-2.5 text-xs font-semibold text-muted-foreground">
          {prefix}
        </span>
      )}
      <input
        id={id}
        aria-label={ariaLabel}
        type="text"
        inputMode="decimal"
        disabled={disabled}
        placeholder={placeholder}
        value={displayed}
        onFocus={() => {
          setFocused(true);
          setDraft(value !== "" ? formatIndonesianNumber(value, dp) : "");
        }}
        onBlur={() => {
          setFocused(false);
          const parsed = parseDecimalInput(draft, dp);
          if (parsed !== null) {
            onChange(parsed);
          } else if (draft.trim() === "") {
            onChange("0");
          }
        }}
        onChange={(e) => {
          const nextRaw = e.target.value;
          setDraft(nextRaw);
          if (nextRaw.trim() === "") {
            onChange("0");
            return;
          }
          const parsed = parseDecimalInput(nextRaw, dp);
          if (parsed !== null) {
            onChange(parsed);
          }
        }}
        className={`h-9 w-full rounded-lg border border-border-strong bg-surface py-1.5 pr-2.5 text-right text-sm tabular-nums text-foreground placeholder:text-quiet transition-colors focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20 disabled:cursor-not-allowed disabled:bg-muted disabled:text-quiet ${
          prefix ? "pl-8" : "pl-2.5"
        } ${className}`}
      />
    </div>
  );
}

export function MoneyInput(props: Omit<BaseDecimalInputProps, "prefix" | "dp">) {
  return <FormattedNumberInput {...props} dp={2} prefix="Rp" />;
}

export function DecimalInput({
  dp = 6,
  ...props
}: Omit<BaseDecimalInputProps, "prefix">) {
  return <FormattedNumberInput {...props} dp={dp} />;
}
