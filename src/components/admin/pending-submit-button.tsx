"use client";

import type { ReactNode } from "react";
import type { ButtonHTMLAttributes } from "react";
import { useFormStatus } from "react-dom";

export function PendingSubmitButton({ children, pendingLabel, className, disabled = false, formAction, name, value }: {
  children: ReactNode; pendingLabel: string; className: string; disabled?: boolean; formAction?: ButtonHTMLAttributes<HTMLButtonElement>["formAction"];
  name?: string; value?: string;
}) {
  const { pending } = useFormStatus();
  return <button aria-live="polite" className={className} disabled={disabled || pending} formAction={formAction} name={name} value={value} type="submit">{pending ? pendingLabel : children}</button>;
}
