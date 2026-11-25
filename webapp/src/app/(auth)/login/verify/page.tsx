import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { safeNext } from "@/lib/access";
import { authState } from "@/lib/session";
import { startEnrollment, verifiedTotpFactors } from "@/lib/supabase/mfa";
import { supabaseServer } from "@/lib/supabase/server";
import { AuthShell, Alert } from "../../_components/AuthShell";
import { CodeForm, EnrollPanel } from "../../_components/Mfa";
import { ERRORS, NOTICES, message } from "../../_components/messages";
import { SignOutInline } from "../../_components/SignOutInline";

export const metadata: Metadata = { title: "Two-step verification" };

export default async function Verify({ searchParams }: { searchParams: Promise<{ error?: string; next?: string; reason?: string }> }) {
  const sp = await searchParams;
  const next = safeNext(sp.next);
  const { state } = await authState();
  if (state.kind === "ok") redirect(next);
  if (state.kind === "anon") redirect("/login");
  if (state.kind === "denied") redirect("/login?error=denied");
  if (state.kind === "needs_password") redirect("/setup");

  const sb = await supabaseServer();
  const factors = await verifiedTotpFactors(sb);
  const error = message(ERRORS, sp.error);
  const notice = sp.reason === "stale" ? NOTICES.stale : null;
  const footer = <SignOutInline email={state.email} />;

  if (factors.length > 0) {
    const factor = [...factors].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))[0];
    return (
      <AuthShell title="Two-step verification" sub="Enter the 6-digit code from your authenticator app." footer={footer}>
        {error && <Alert tone="error">{error}</Alert>}
        {!error && notice && <Alert tone="notice">{notice}</Alert>}
        <CodeForm factorId={factor.id} mode="login" next={next === "/" ? undefined : next} />
      </AuthShell>
    );
  }

  const enrollment = await startEnrollment(sb);
  return (
    <AuthShell
      wide
      title="Set up two-step verification"
      sub="Your account needs an authenticator app before you can continue. You will enter a code from it each time you sign in."
      footer={footer}
    >
      {error && <Alert tone="error">{error}</Alert>}
      {enrollment ? <EnrollPanel enrollment={enrollment} mode="login" next={next === "/" ? undefined : next} /> : <Alert tone="error">{ERRORS.enroll}</Alert>}
    </AuthShell>
  );
}
