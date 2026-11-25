import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { PageTitle } from "@/components/ui";
import { devBypassEmail } from "@/lib/access";
import { authState } from "@/lib/session";
import { startEnrollment } from "@/lib/supabase/mfa";
import { supabaseServer } from "@/lib/supabase/server";
import { EnrollPanel } from "@/app/(auth)/_components/Mfa";
import { ERRORS, message } from "@/app/(auth)/_components/messages";

export const metadata: Metadata = { title: "Replace authenticator" };

/** Adds a new authenticator; the old one is removed only after the new code is confirmed. */
export default async function ReplaceAuthenticator({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const sp = await searchParams;
  const { state, claims } = await authState();
  if (state.kind !== "ok") redirect("/login");
  if (devBypassEmail() || !claims) redirect("/account");

  const enrollment = await startEnrollment(await supabaseServer());
  const error = message(ERRORS, sp.error);
  return (
    <div className="max-w-xl">
      <PageTitle title="Replace authenticator" sub="Scan the new code with the app you want to use from now on.">
        <Link href="/account" className="btn">
          Cancel
        </Link>
      </PageTitle>
      <div className="card px-6 py-6">
        {error && (
          <div role="alert" className="mb-4 rounded-md px-3 py-2.5 text-[12.5px] bg-bad-soft text-bad">
            {error}
          </div>
        )}
        {enrollment ? <EnrollPanel enrollment={enrollment} mode="replace" /> : <p className="text-[12.5px] text-bad">{ERRORS.enroll}</p>}
      </div>
    </div>
  );
}
