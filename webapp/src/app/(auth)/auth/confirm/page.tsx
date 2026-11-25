import type { Metadata } from "next";
import Link from "next/link";
import { AuthShell } from "../../_components/AuthShell";

export const metadata: Metadata = { title: "Set up your account" };

/**
 * Landing page for setup links. Opening the link changes nothing; the one-time token is only spent when the person
 * presses Continue (POST /auth/link), so link previews in chat or email cannot use it up.
 */
export default async function Confirm({ searchParams }: { searchParams: Promise<{ token_hash?: string; type?: string }> }) {
  const sp = await searchParams;
  const ok = !!sp.token_hash && ["invite", "recovery", "magiclink", "email"].includes(sp.type ?? "");
  if (!ok) {
    return (
      <AuthShell title="This link is incomplete" sub="Open the full setup link you were sent, or ask the study lead for a new one.">
        <Link href="/login" className="btn btn-lg w-full">
          Go to sign in
        </Link>
      </AuthShell>
    );
  }
  const invite = sp.type === "invite";
  return (
    <AuthShell
      title={invite ? "Set up your account" : "Reset your sign-in"}
      sub={
        invite
          ? "You have been invited to the MedAgentBench study workspace. Next you will choose a password and connect an authenticator app."
          : "Next you will choose a new password and confirm (or reconnect) your authenticator app."
      }
      footer="The link works once. If it has expired, ask the study lead for a new one."
    >
      <form action="/auth/link" method="post">
        <input type="hidden" name="token_hash" value={sp.token_hash} />
        <input type="hidden" name="type" value={sp.type} />
        <button type="submit" className="btn btn-primary btn-lg w-full">
          Continue
        </button>
      </form>
    </AuthShell>
  );
}
