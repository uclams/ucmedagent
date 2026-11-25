"use client";
import { useState } from "react";

/** Copies a command to the clipboard and shows "Copied" for a moment. */
export function CopyButton({ text, className = "" }: { text: string; className?: string }) {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      className={`btn btn-sm ${className}`}
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text);
          setDone(true);
          setTimeout(() => setDone(false), 1500);
        } catch {
          setDone(false);
        }
      }}
      aria-label="Copy to clipboard"
    >
      {done ? "Copied" : "Copy"}
    </button>
  );
}
