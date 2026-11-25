import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { safeNext } from "@/lib/access";
import { authState } from "@/lib/session";
import { AjaxForm } from "../_components/AjaxForm";
import { AuthShell, Alert, Field } from "../_components/AuthShell";
import { EhrAgentDiagram } from "../_components/EhrAgentDiagram";
import { ERRORS, NOTICES, message } from "../_components/messages";

export const metadata: Metadata = { title: "Sign in" };

export default async function Login({ searchParams }: { searchParams: Promise<{ error?: string; notice?: string; next?: string }> }) {
  const sp = await searchParams;
  const next = safeNext(sp.next);
  const { state } = await authState();
  if (state.kind === "ok") redirect(next);

  const error = message(ERRORS, sp.error);
  const notice = message(NOTICES, sp.notice);
  return (
    <div className="w-full max-w-[1260px] grid gap-10 lg:grid-cols-[380px_minmax(0,1fr)] lg:items-center">
      <div className="w-full max-w-[400px] mx-auto lg:mx-0">
        <AuthShell
          title="Sign in"
          sub="MedAgentBench study workspace"
          footer="Access is limited to the MedAgentBench study team. Ask the study lead for an invite."
        >
          {error && <Alert tone="error">{error}</Alert>}
          {!error && notice && <Alert tone="notice">{notice}</Alert>}
          <AjaxForm action="/auth/login" focusOnError="password">
            {next !== "/" && <input type="hidden" name="next" value={next} />}
            <Field label="Email">
              <input name="email" type="email" required autoFocus autoComplete="username" spellCheck={false} className="input input-lg w-full" />
            </Field>
            <Field label="Password">
              <input name="password" type="password" required autoComplete="current-password" className="input input-lg w-full" />
            </Field>
            <button type="submit" className="btn btn-primary btn-lg w-full">
              Continue
            </button>
          </AjaxForm>
          <p className="mt-5 text-[12px] text-muted leading-relaxed">
            Next you will enter a code from your authenticator app. Forgot your password or lost your phone? The study lead can send you a new setup link.
          </p>
        </AuthShell>
      </div>
      <div className="w-full min-w-0">
        <EhrAgentDiagram />
      </div>
    </div>
  );
}
