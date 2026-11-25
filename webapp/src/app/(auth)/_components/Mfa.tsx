import { AjaxForm } from "./AjaxForm";
import { CopyButton } from "./CopyButton";
import type { Enrollment } from "@/lib/supabase/mfa";

type Mode = "login" | "setup" | "replace";

/** The 6-digit code form. Posts to /auth/mfa/verify; `mode` decides where success and failure land. */
export function CodeForm({ factorId, mode, next, submitLabel = "Verify" }: { factorId: string; mode: Mode; next?: string; submitLabel?: string }) {
  return (
    <AjaxForm action="/auth/mfa/verify" focusOnError="code">
      <input type="hidden" name="factor_id" value={factorId} />
      <input type="hidden" name="mode" value={mode} />
      {next && <input type="hidden" name="next" value={next} />}
      <label className="block">
        <span className="block text-[12.5px] font-medium text-fg mb-1.5">6-digit code</span>
        <input
          name="code"
          required
          autoFocus
          inputMode="numeric"
          autoComplete="one-time-code"
          pattern="[0-9 ]{6,7}"
          maxLength={7}
          placeholder="000000"
          aria-describedby="code-hint"
          className="input input-lg w-full mono text-center text-[18px] tracking-[0.35em]"
        />
        <span id="code-hint" className="block mt-1.5 text-[11.5px] text-muted">
          The code changes every 30 seconds.
        </span>
      </label>
      <button type="submit" className="btn btn-primary btn-lg w-full">
        {submitLabel}
      </button>
    </AjaxForm>
  );
}

const APPS = "Google Authenticator, Microsoft Authenticator, 1Password, Authy or Apple Passwords";

/** QR code, manual key and the confirmation code for a new authenticator. */
export function EnrollPanel({ enrollment, mode, next }: { enrollment: Enrollment; mode: Mode; next?: string }) {
  const grouped = enrollment.secret.match(/.{1,4}/g)?.join(" ") ?? enrollment.secret;
  return (
    <ol className="space-y-6">
      <li>
        <div className="text-[13px] font-medium text-fg">1. Scan this code with your authenticator app</div>
        <p className="mt-1 text-[12px] text-muted">Any app with time-based codes works: {APPS}.</p>
        <div className="mt-4 flex justify-center">
          {/* eslint-disable-next-line @next/next/no-img-element -- inline SVG data URI from Supabase */}
          <img
            src={enrollment.qr}
            alt="QR code for adding MedAgentBench UCLA to an authenticator app"
            width={176}
            height={176}
            className="rounded-lg border border-border bg-white p-2.5"
          />
        </div>
        <details className="mt-4">
          <summary className="cursor-pointer text-[12.5px] text-accent font-medium select-none">Can&apos;t scan? Enter a setup key instead</summary>
          <div className="mt-2 flex items-center gap-2">
            <code
              data-testid="totp-secret"
              className="flex-1 min-w-0 rounded-md border border-border bg-panel-2 px-2.5 py-2 mono text-[12.5px] break-all select-all"
            >
              {grouped}
            </code>
            <CopyButton text={enrollment.secret} />
          </div>
          <p className="mt-2 text-[11.5px] text-muted">
            Choose a time-based key. On a phone you can also{" "}
            <a className="link" href={enrollment.uri}>
              open it in your authenticator app
            </a>
            .
          </p>
        </details>
      </li>
      <li>
        <div className="text-[13px] font-medium text-fg mb-3">2. Enter the code the app shows</div>
        <CodeForm
          factorId={enrollment.factorId}
          mode={mode}
          next={next}
          submitLabel={mode === "replace" ? "Confirm new authenticator" : "Turn on two-step verification"}
        />
      </li>
    </ol>
  );
}

/** New password + confirmation. */
export function PasswordForm({ returnTo, submitLabel, compact = false }: { returnTo: "setup" | "account"; submitLabel: string; compact?: boolean }) {
  return (
    <AjaxForm action="/auth/password" focusOnError="password">
      <input type="hidden" name="return_to" value={returnTo} />
      <label className="block">
        <span className="block text-[12.5px] font-medium text-fg mb-1.5">New password</span>
        <input
          name="password"
          type="password"
          required
          minLength={12}
          maxLength={128}
          autoComplete="new-password"
          className={`input ${compact ? "" : "input-lg"} w-full`}
        />
        <span className="block mt-1.5 text-[11.5px] text-muted">At least 12 characters, with letters and at least one number.</span>
      </label>
      <label className="block">
        <span className="block text-[12.5px] font-medium text-fg mb-1.5">Confirm password</span>
        <input name="confirm" type="password" required minLength={12} maxLength={128} autoComplete="new-password" className={`input ${compact ? "" : "input-lg"} w-full`} />
      </label>
      <button type="submit" className={compact ? "btn btn-primary" : "btn btn-primary btn-lg w-full"}>
        {submitLabel}
      </button>
    </AjaxForm>
  );
}
