import type { Metadata } from "next";
import Link from "next/link";
import { PageTitle, Section } from "@/components/ui";
import { devBypassEmail } from "@/lib/access";
import { authState } from "@/lib/session";
import { verifiedTotpFactors } from "@/lib/supabase/mfa";
import { totpVerifiedAt } from "@/lib/supabase/policy";
import { supabaseServer } from "@/lib/supabase/server";
import { PasswordForm } from "@/app/(auth)/_components/Mfa";
import { ERRORS, message } from "@/app/(auth)/_components/messages";

export const metadata: Metadata = { title: "Account & security" };

const SAVED: Record<string, string> = {
  password: "Password updated.",
  authenticator: "Authenticator replaced. Codes from the previous app no longer work.",
};

const when = (iso: string | number) =>
  new Date(iso).toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short", timeZone: "America/Los_Angeles" }) + " PT";

export default async function Account({ searchParams }: { searchParams: Promise<{ saved?: string; error?: string }> }) {
  const sp = await searchParams;
  const { state, claims } = await authState();
  const email = state.kind === "ok" ? state.email : "";

  if (devBypassEmail() || !claims) {
    return (
      <div className="max-w-2xl">
        <PageTitle title="Account & security" sub={email} />
        <Section title="Development sign-in">
          <p className="px-3 py-3 text-[12.5px] text-muted">
            DEV_USER_EMAIL is set, so this local server skips sign-in. Password and authenticator settings need Supabase Auth.
          </p>
        </Section>
      </div>
    );
  }

  const factors = await verifiedTotpFactors(await supabaseServer());
  const lastCode = totpVerifiedAt(claims);
  const saved = message(SAVED, sp.saved);
  const error = message(ERRORS, sp.error);

  return (
    <div className="max-w-2xl">
      <PageTitle title="Account & security" sub="Your sign-in details for the MedAgentBench study workspace." />
      {saved && (
        <div role="status" className="mb-4 rounded-md px-3 py-2.5 text-[12.5px] bg-ok-soft text-ok">
          {saved}
        </div>
      )}
      {error && (
        <div role="alert" className="mb-4 rounded-md px-3 py-2.5 text-[12.5px] bg-bad-soft text-bad">
          {error}
        </div>
      )}
      <div className="space-y-4">
        <Section title="Profile">
          <dl className="grid grid-cols-[160px_1fr] gap-y-2 px-3 py-3 text-[12.5px]">
            <dt className="text-muted">Email</dt>
            <dd className="font-medium">{email}</dd>
            <dt className="text-muted">Access</dt>
            <dd>Study team member</dd>
            <dt className="text-muted">Last code entered</dt>
            <dd>{lastCode ? when(lastCode * 1000) : "—"}</dd>
          </dl>
        </Section>

        <Section
          title="Two-step verification"
          actions={
            <Link href="/account/authenticator" className="btn btn-sm">
              Replace authenticator
            </Link>
          }
        >
          <div className="px-3 py-3 text-[12.5px] space-y-2">
            <div className="flex items-center gap-2">
              <span className="badge badge-ok">On</span>
              <span>A code from your authenticator app is required at sign-in and every 12 hours.</span>
            </div>
            {factors.map((f) => (
              <div key={f.id} className="text-muted">
                {f.name ?? "Authenticator app"} · added {when(f.createdAt)}
              </div>
            ))}
            <p className="text-muted">Replacing it (for example after getting a new phone) asks you to scan a new code; the old app stops working once the new one is confirmed.</p>
          </div>
        </Section>

        <Section title="Password">
          <div id="password" className="px-3 py-3 max-w-sm">
            <PasswordForm returnTo="account" submitLabel="Update password" compact />
          </div>
        </Section>

        <Section title="Sessions">
          <div className="px-3 py-3 text-[12.5px] flex flex-wrap items-center gap-3">
            <p className="text-muted flex-1 min-w-[220px]">Sign out of the workspace on every browser and device, including this one.</p>
            <form action="/auth/signout" method="post">
              <input type="hidden" name="scope" value="global" />
              <button type="submit" className="btn btn-danger">
                Sign out everywhere
              </button>
            </form>
          </div>
        </Section>
      </div>
    </div>
  );
}
