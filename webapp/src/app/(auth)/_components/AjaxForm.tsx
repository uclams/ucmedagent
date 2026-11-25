"use client";
import { useState } from "react";
import { ERRORS } from "./messages";

/**
 * A plain POST form that, when JavaScript is available, submits in place: errors appear above the fields and the
 * page (and any QR code on it) stays as it is. Without JavaScript it falls back to a normal form post.
 */
export function AjaxForm({
  action,
  children,
  className = "space-y-4",
  focusOnError,
}: {
  action: string;
  children: React.ReactNode;
  className?: string;
  /** Name of the field to select after an error (e.g. "code"). */
  focusOnError?: string;
}) {
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const body = new FormData(form);
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(form.action, { method: "POST", body, headers: { Accept: "application/json" }, credentials: "same-origin" });
      const data = (await res.json().catch(() => ({}))) as { redirect?: string; error?: string };
      if (data.redirect) {
        window.location.assign(data.redirect);
        return;
      }
      setError(ERRORS[data.error ?? ""] ?? ERRORS.failed);
      setBusy(false);
      if (focusOnError) {
        const el = form.elements.namedItem(focusOnError);
        if (el instanceof HTMLInputElement) {
          el.focus();
          el.select();
        }
      }
    } catch {
      setError(ERRORS.failed);
      setBusy(false);
    }
  }

  return (
    <form action={action} method="post" onSubmit={onSubmit} aria-busy={busy}>
      {error && (
        <div role="alert" className="mb-4 rounded-md px-3 py-2.5 text-[12.5px] leading-snug bg-bad-soft text-bad">
          {error}
        </div>
      )}
      <fieldset disabled={busy} className={`${className} disabled:opacity-80`}>
        {children}
      </fieldset>
    </form>
  );
}
