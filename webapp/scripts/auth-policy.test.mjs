// Unit tests for the sign-in policy (pnpm test:auth). Uses Node's built-in test runner and type stripping.
import test from "node:test";
import assert from "node:assert/strict";
import { canSetPassword, evaluate, MFA_MAX_AGE_S, passwordProblem } from "../src/lib/supabase/policy.ts";

const NOW = 1_800_000_000;
const allowed = (e) => e === "a@x.edu";
const base = { sub: "u1", email: "A@x.edu", user_metadata: { password_set_at: "2026-01-01T00:00:00Z" } };

test("no session is anonymous", () => {
  assert.equal(evaluate(null, allowed, NOW).kind, "anon");
});

test("allowlist is checked before anything else", () => {
  const s = evaluate({ ...base, email: "b@x.edu", aal: "aal2", amr: [{ method: "totp", timestamp: NOW }] }, allowed, NOW);
  assert.equal(s.kind, "denied");
});

test("password only (aal1) needs the authenticator step", () => {
  const s = evaluate({ ...base, aal: "aal1", amr: [{ method: "password", timestamp: NOW }] }, allowed, NOW);
  assert.deepEqual(s, { kind: "needs_mfa", email: "a@x.edu", reason: "aal1" });
});

test("fresh aal2 is allowed; email is normalised", () => {
  const s = evaluate({ ...base, aal: "aal2", amr: [{ method: "password", timestamp: NOW - 60 }, { method: "totp", timestamp: NOW - 30 }] }, allowed, NOW);
  assert.deepEqual(s, { kind: "ok", email: "a@x.edu", userId: "u1" });
});

test("a code older than 12 hours must be entered again", () => {
  const s = evaluate({ ...base, aal: "aal2", amr: [{ method: "totp", timestamp: NOW - MFA_MAX_AGE_S - 1 }] }, allowed, NOW);
  assert.deepEqual(s, { kind: "needs_mfa", email: "a@x.edu", reason: "stale" });
});

test("a setup-link session without a password goes to setup first", () => {
  const s = evaluate({ sub: "u1", email: "a@x.edu", aal: "aal1", amr: [{ method: "otp", timestamp: NOW }], user_metadata: {} }, allowed, NOW);
  assert.equal(s.kind, "needs_password");
});

test("a reset link opened after the last password change also goes to setup first", () => {
  const meta = { password_set_at: new Date((NOW - 86400) * 1000).toISOString() };
  const s = evaluate({ sub: "u1", email: "a@x.edu", aal: "aal1", amr: [{ method: "otp", timestamp: NOW - 60 }], user_metadata: meta }, allowed, NOW);
  assert.equal(s.kind, "needs_password");
  const after = { password_set_at: new Date((NOW - 30) * 1000).toISOString() };
  const t = evaluate({ sub: "u1", email: "a@x.edu", aal: "aal1", amr: [{ method: "otp", timestamp: NOW - 60 }], user_metadata: after }, allowed, NOW);
  assert.equal(t.kind, "needs_mfa");
});

test("setting a password: allowed from a fresh link or fresh code, refused from a password-only session", () => {
  assert.equal(canSetPassword({ sub: "u", amr: [{ method: "otp", timestamp: NOW - 120 }] }, NOW), true);
  assert.equal(canSetPassword({ sub: "u", amr: [{ method: "otp", timestamp: NOW - 7200 }] }, NOW), false);
  assert.equal(canSetPassword({ sub: "u", aal: "aal1", amr: [{ method: "password", timestamp: NOW }] }, NOW), false);
  assert.equal(canSetPassword({ sub: "u", aal: "aal2", amr: [{ method: "totp", timestamp: NOW }] }, NOW), true);
});

test("password rule: 12+ characters with letters and digits", () => {
  assert.equal(passwordProblem("short1"), "short");
  assert.equal(passwordProblem("lettersonlylong"), "weak");
  assert.equal(passwordProblem("123456789012"), "weak");
  assert.equal(passwordProblem("correct horse 42"), null);
});
