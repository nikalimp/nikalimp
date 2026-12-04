"use client";

import { useRef } from "react";
import { cn } from "@/lib/utils";

type OtpFieldProps = {
  value: string;
  onValueChange: (value: string) => void;
  length?: number;
  invalid?: boolean;
  disabled?: boolean;
  id?: string;
  className?: string;
};

/** 6-значное поле ввода одноразового кода (в стиле coss p-otp-field-7): автопереход, вставка буфера, Backspace и стрелки. */
export function OtpField({
  value,
  onValueChange,
  length = 6,
  invalid = false,
  disabled = false,
  id,
  className,
}: OtpFieldProps) {
  const inputsRef = useRef<Array<HTMLInputElement | null>>([]);
  const digits = value.replace(/\D/g, "").slice(0, length);
  const slots = Array.from({ length }, (_, i) => digits[i] ?? "");

  function focusSlot(index: number) {
    const clamped = Math.max(0, Math.min(length - 1, index));
    const el = inputsRef.current[clamped];
    if (el) {
      el.focus();
      el.select();
    }
  }

  function updateAt(index: number, raw: string) {
    const clean = raw.replace(/\D/g, "");
    if (!clean) {
      const next = slots.slice();
      next[index] = "";
      onValueChange(next.join(""));
      return;
    }
    if (clean.length > 1) {
      const next = slots.slice();
      for (let i = 0; i < clean.length && index + i < length; i++) {
        next[index + i] = clean[i];
      }
      const joined = next.join("");
      onValueChange(joined);
      focusSlot(Math.min(index + clean.length, length - 1));
      return;
    }
    const next = slots.slice();
    next[index] = clean;
    onValueChange(next.join(""));
    if (index < length - 1) focusSlot(index + 1);
  }

  function handleKeyDown(index: number, e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Backspace") {
      e.preventDefault();
      if (slots[index]) {
        const next = slots.slice();
        next[index] = "";
        onValueChange(next.join(""));
      } else if (index > 0) {
        const next = slots.slice();
        next[index - 1] = "";
        onValueChange(next.join(""));
        focusSlot(index - 1);
      }
    } else if (e.key === "ArrowLeft" && index > 0) {
      e.preventDefault();
      focusSlot(index - 1);
    } else if (e.key === "ArrowRight" && index < length - 1) {
      e.preventDefault();
      focusSlot(index + 1);
    }
  }

  function handlePaste(index: number, e: React.ClipboardEvent<HTMLInputElement>) {
    const pasted = e.clipboardData.getData("text").replace(/\D/g, "").slice(0, length);
    if (!pasted) return;
    e.preventDefault();
    if (pasted.length === length) {
      onValueChange(pasted);
      focusSlot(length - 1);
      return;
    }
    updateAt(index, pasted);
  }

  return (
    <div role="group" aria-label="Код подтверждения из 6 цифр" className={cn("flex items-center justify-center gap-2", className)}>
      {slots.map((ch, i) => (
        <input
          key={i}
          ref={(el) => {
            inputsRef.current[i] = el;
          }}
          id={i === 0 ? id : undefined}
          type="text"
          inputMode="numeric"
          autoComplete={i === 0 ? "one-time-code" : "off"}
          pattern="[0-9]*"
          maxLength={length}
          disabled={disabled}
          value={ch}
          aria-invalid={invalid || undefined}
          aria-label={`Цифра ${i + 1} из ${length}`}
          onFocus={(e) => e.currentTarget.select()}
          onChange={(e) => updateAt(i, e.target.value)}
          onKeyDown={(e) => handleKeyDown(i, e)}
          onPaste={(e) => handlePaste(i, e)}
          className={cn(
            "h-12 w-11 rounded-lg border bg-background text-center font-mono text-lg font-medium tabular-nums shadow-xs outline-none transition-[border-color,box-shadow] sm:w-12",
            "focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/40",
            "disabled:cursor-not-allowed disabled:opacity-50",
            invalid && "border-red-500/70 text-red-600 focus-visible:border-red-500 focus-visible:ring-red-500/25 dark:text-red-400",
          )}
        />
      ))}
    </div>
  );
}
