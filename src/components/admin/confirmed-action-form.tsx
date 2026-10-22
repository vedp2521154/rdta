"use client";

import type { ReactNode } from "react";

export function ConfirmedActionForm({
  action, fields, confirmMessage, children, className = "",
}: {
  action: (formData: FormData) => void | Promise<void>;
  fields: Record<string, string | number>;
  confirmMessage: string;
  children: ReactNode;
  className?: string;
}) {
  return <form action={action} className={className} onSubmit={(event) => {
    if (!window.confirm(confirmMessage)) event.preventDefault();
  }}>
    {Object.entries(fields).map(([name, value]) => <input key={name} name={name} type="hidden" value={String(value)} />)}
    <button className="button-secondary" type="submit">{children}</button>
  </form>;
}
