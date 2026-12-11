import type React from "react";

/**
 * Sanitizes input to allow only non-negative whole numbers or decimals
 * (digits and at most one decimal point).
 */
export function sanitizeDecimalInput(raw: string): string {
  const cleaned = raw.replace(/[^0-9.]/g, "");
  const dotIdx = cleaned.indexOf(".");
  if (dotIdx === -1) return cleaned;
  return cleaned.slice(0, dotIdx + 1) + cleaned.slice(dotIdx + 1).replace(/\./g, "");
}

/**
 * Blocks scientific-notation/sign characters ('e', 'E', '+', '-') and non-numeric keys
 * while allowing digits, single decimal point, navigation, and standard shortcuts.
 */
export function handleDecimalKeyDown(e: React.KeyboardEvent<HTMLInputElement>): void {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  const allowedControl = [
    "Backspace",
    "Delete",
    "Tab",
    "Enter",
    "Escape",
    "ArrowLeft",
    "ArrowRight",
    "ArrowUp",
    "ArrowDown",
    "Home",
    "End",
  ];
  if (allowedControl.includes(e.key)) return;
  if (/^[0-9]$/.test(e.key)) return;
  if (e.key === "." && !e.currentTarget.value.includes(".")) return;
  e.preventDefault();
}
