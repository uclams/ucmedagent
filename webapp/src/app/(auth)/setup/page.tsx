import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { authState } from "@/lib/session";
import { startEnrollment, verifiedTotpFactors } from "@/lib/supabase/mfa";
import { canSetPassword, linkAuthAt } from "@/lib/supabase/policy";
import { supabaseServer } from "@/lib/supabase/server";
import { AuthShell, Alert } from "../_components/AuthShell";
import { CodeForm, EnrollPanel, PasswordForm } from "../_components/Mfa";
import { ERRORS, message } from "../_components/messages";
import { SignOutInline } from "../_components/SignOutInline";

export const metadata: Metadata = { title: "Set up your account" };

/** Two steps after opening a setup link: choose a password, then connect (or confirm) an authenticator app. */
export default async function Setup({ searchParams }: { searchParams: Promise<{ error?: string; step?: string }> }) {
  const sp = await searchParams;
  const { state, claims } = await authState();
  if (state.kind === "ok") redirect("/");
  if (state.kind === "anon" || !claims) redirect("/login?error=session");
  if (state.kind === "denied") redirect("/login?error=denied");

  const error = message(ERRORS, sp.error);
  const footer = <SignOutInline email={state.email} />;
  const link = linkAuthAt(claims);
  const setMs = Date.parse(String(claims.user_metadata?.password_set_at ?? ""));
  const passwordPending = link !== null && (!Number.isFinite(setMs) || Math.floor(setMs / 1000) < link);

  if (passwordPending) {
    if (!canSetPassword(claims)) {
      return (
        <AuthShell title="This setup link has expired" sub="Setup links work for one hour after you open them. Ask the study lead for a new link." footer={footer}>
          <Link href="/login" className="btn btn-lg w-full">
            Back to sign in
          </Link>
        </AuthShell>
      );
    }
    return (
      <AuthShell progress={{ step: 1, of: 2 }} eyebrow="Step 1 of 2" title="Create a password" sub="You will use it with your email address to sign in." footer={footer}>
        {error && <Alert tone="error">{error}</Alert>}
        <PasswordForm returnTo="setup" submitLabel="Save password and continue" />
      </AuthShell>
    );
  }

  const sb = await supabaseServer();
  const factors = await verifiedTotpFactors(sb);
  if (factors.length > 0) {
    const factor = [...factors].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))[0];
    return (
      <AuthShell progress={{ step: 2, of: 2 }} eyebrow="Step 2 of 2" title="Confirm your authenticator" sub="Enter the 6-digit code from the authenticator app you already use for MedAgentBench." footer={footer}>
        {error && <Alert tone="error">{error}</Alert>}
        <CodeForm factorId={factor.id} mode="setup" />
      </AuthShell>
    );
  }

  const enrollment = await startEnrollment(sb);
  return (
    <AuthShell
      wide
      progress={{ step: 2, of: 2 }}
      eyebrow="Step 2 of 2"
      title="Set up two-step verification"
      sub="Each time you sign in you will also enter a code from an authenticator app on your phone."
      footer={footer}
    >
      {error && <Alert tone="error">{error}</Alert>}
      {enrollment ? <EnrollPanel enrollment={enrollment} mode="setup" /> : <Alert tone="error">{ERRORS.enroll}</Alert>}
    </AuthShell>
  );
}
