import type { ButtonHTMLAttributes } from "react";
export type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & { variant?: "primary" | "secondary"; busy?: boolean };
/** Always a real <button>, so keyboard and screen reader users get it for free; busy disables it and says why. */
export function Button({ variant = "primary", busy = false, disabled, children, ...rest }: ButtonProps) {
  return (
    <button type="button" {...rest} className={`ph-btn ph-btn-${variant}`} disabled={disabled || busy} aria-busy={busy || undefined}>
      {busy ? "Working…" : children}
    </button>
  );
}
