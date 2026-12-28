"use client";

import type { CSSProperties } from "react";

type Props = {
  action: (formData: FormData) => void | Promise<void>;
  fields: Record<string, string>;
  label: string;
  confirmText?: string;
  tone?: "ok" | "warn" | "danger" | "neutral";
};

const tones: Record<NonNullable<Props["tone"]>, CSSProperties> = {
  ok: { border: "1px solid #166534", background: "#166534", color: "#fff" },
  warn: { border: "1px solid #b45309", background: "#fff7ed", color: "#9a3412" },
  danger: { border: "1px solid #b91c1c", background: "#fff", color: "#b91c1c" },
  neutral: { border: "1px solid #cbd5e1", background: "#fff", color: "#0f172a" },
};

export default function AdminActionButton({
  action,
  fields,
  label,
  confirmText,
  tone = "neutral",
}: Props) {
  return (
    <form
      action={action}
      onSubmit={(e) => {
        if (confirmText && !window.confirm(confirmText)) e.preventDefault();
      }}
    >
      {Object.entries(fields).map(([name, value]) => (
        <input key={name} type="hidden" name={name} value={value} />
      ))}
      <button
        type="submit"
        style={{
          ...tones[tone],
          padding: "6px 10px",
          borderRadius: 8,
          fontWeight: 800,
          fontSize: 12,
          cursor: "pointer",
          whiteSpace: "nowrap",
        }}
      >
        {label}
      </button>
    </form>
  );
}
