#!/usr/bin/env node
/**
 * End-to-end check of sign-in against a running server and the real Supabase Auth project (pnpm e2e:auth).
 *
 * Creates two throwaway accounts (one allowlisted, one not), walks the full flow over HTTP with a cookie jar —
 * setup link, password, authenticator enrollment, sign-out, sign-in with password + code — checks the refusals,
 * then deletes both accounts. Codes are computed here (RFC 6238, HMAC-SHA1), exactly as an authenticator app would.
 *
 * Needs: the server running with E2E_ALLOWED in ALLOWED_EMAILS (and E2E_DENIED not in it), DEV_USER_EMAIL unset,
 * NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY and SUPABASE_SECRET_KEY (env or webapp/.env.local).
 */
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createClient } from "@supabase/supabase-js";
import { createServerClient } from "@supabase/ssr";

const here = path.dirname(fileURLToPath(import.meta.url));
const envFile = path.join(here, "..", ".env.local");
if (fs.existsSync(envFile)) {
  for (const raw of fs.readFileSync(envFile, "utf8").split(/\r?\n/)) {
    const m = raw.trim().match(/^([A-Za-z0-9_]+)\s*=\s*(.*)$/);
    if (m && !raw.trim().startsWith("#") && process.env[m[1]] === undefined) process.env[m[1]] = m[2];
  }
}

const BASE = (process.env.E2E_BASE_URL || "http://localhost:3201").replace(/\/+$/, "");
const URL_ = process.env.NEXT_PUBLIC_SUPABASE_URL;
const PUB = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
const SECRET = process.env.SUPABASE_SECRET_KEY;
const ALLOWED_EMAIL = process.env.E2E_ALLOWED || "mab-e2e-allowed@example.com";
const DENIED_EMAIL = process.env.E2E_DENIED || "mab-e2e-denied@example.com";
if (!URL_ || !PUB || !SECRET) throw new Error("missing Supabase env");
const admin = createClient(URL_, SECRET, { auth: { autoRefreshToken: false, persistSession: false } }).auth.admin;

// ---------- TOTP (RFC 6238) ----------
function base32(s) {
  const A = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
  let bits = 0, value = 0;
  const out = [];
  for (const ch of s.replace(/[\s=]/g, "").toUpperCase()) {
    const i = A.indexOf(ch);
    if (i < 0) throw new Error("bad base32");
    value = (value << 5) | i;
    bits += 5;
    if (bits >= 8) {
      out.push((value >>> (bits - 8)) & 0xff);
      bits -= 8;
    }
  }
  return Buffer.from(out);
}
function totp(key, ms = Date.now(), digits = 6) {
  const msg = Buffer.alloc(8);
  msg.writeBigUInt64BE(BigInt(Math.floor(ms / 1000 / 30)));
  const h = crypto.createHmac("sha1", key).update(msg).digest();
  const o = h[h.length - 1] & 0xf;
  return String((h.readUInt32BE(o) & 0x7fffffff) % 10 ** digits).padStart(digits, "0");
}
// RFC 6238 appendix B, SHA-1, T = 59 s -> 94287082
if (totp(Buffer.from("12345678901234567890"), 59_000, 8) !== "94287082") throw new Error("TOTP self-test failed");

// ---------- tiny cookie jar + HTTP ----------
class Jar {
  constructor() {
    this.c = new Map();
    this.flags = new Map();
  }
  absorb(res) {
    for (const line of res.headers.getSetCookie()) {
      const [pair, ...attrs] = line.split(";");
      const eq = pair.indexOf("=");
      const name = pair.slice(0, eq).trim();
      const value = pair.slice(eq + 1).trim();
      const a = attrs.map((x) => x.trim().toLowerCase());
      const gone = a.some((x) => x === "max-age=0") || a.some((x) => x.startsWith("expires=") && Date.parse(x.slice(8)) < Date.now()) || value === "";
      if (gone) this.c.delete(name);
      else this.c.set(name, value);
      this.flags.set(name, a);
    }
  }
  header() {
    return [...this.c].map(([k, v]) => `${k}=${v}`).join("; ");
  }
  auth() {
    return [...this.c.keys()].filter((k) => k.startsWith("sb-") && k.includes("-auth-token"));
  }
}

async function call(jar, method, p, { form, json = false, origin = BASE, site } = {}) {
  const headers = { cookie: jar.header() };
  if (origin) headers.origin = origin;
  if (site) headers["sec-fetch-site"] = site;
  if (json) headers.accept = "application/json";
  let body;
  if (form) {
    body = new URLSearchParams(form).toString();
    headers["content-type"] = "application/x-www-form-urlencoded";
  }
  const res = await fetch(BASE + p, { method, headers, body, redirect: "manual" });
  jar.absorb(res);
  const text = await res.text();
  let data = null;
  try {
    data = JSON.parse(text);
  } catch {}
  return { status: res.status, location: res.headers.get("location") ?? "", text, data };
}
const loc = (r) => (r.location ? new URL(r.location, BASE).pathname + new URL(r.location, BASE).search : "");

// ---------- checks ----------
const results = [];
function check(name, ok, detail = "") {
  results.push({ name, ok: !!ok });
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? `  (${detail})` : ""}`);
}

async function removeUser(email) {
  for (let page = 1; page < 20; page++) {
    const { data } = await admin.listUsers({ page, perPage: 200 });
    for (const u of data?.users ?? []) if ((u.email ?? "").toLowerCase() === email) await admin.deleteUser(u.id);
    if ((data?.users ?? []).length < 200) break;
  }
}
async function exists(email) {
  for (let page = 1; page < 20; page++) {
    const { data } = await admin.listUsers({ page, perPage: 200 });
    if ((data?.users ?? []).some((u) => (u.email ?? "").toLowerCase() === email)) return true;
    if ((data?.users ?? []).length < 200) return false;
  }
  return false;
}
const nextWindow = async (usedAt) => {
  const w = Math.floor(usedAt / 30000);
  while (Math.floor(Date.now() / 30000) === w) await new Promise((r) => setTimeout(r, 500));
};

const PASSWORD = `e2e-${crypto.randomBytes(9).toString("base64url")}-7x`;

try {
  await removeUser(ALLOWED_EMAIL);
  await removeUser(DENIED_EMAIL);

  // 1. Signed out
  const anon = new Jar();
  let r = await call(anon, "GET", "/");
  check("signed-out page redirects to /login", r.status === 307 && loc(r).startsWith("/login?next="), `${r.status} ${loc(r)}`);
  r = await call(anon, "GET", "/api/export/tasks.json");
  check("signed-out API returns 401", r.status === 401, String(r.status));

  // 2. Setup link (invite)
  const { data: link, error: le } = await admin.generateLink({ type: "invite", email: ALLOWED_EMAIL });
  if (le) throw le;
  const tokenHash = link.properties.hashed_token;
  const vtype = link.properties.verification_type || "invite";
  const jar = new Jar();
  r = await call(jar, "GET", `/auth/confirm?token_hash=${encodeURIComponent(tokenHash)}&type=${vtype}&next=%2Fsetup`);
  check("setup link opens a confirmation page without signing in", r.status === 200 && r.text.includes("Continue") && jar.auth().length === 0);
  r = await call(jar, "POST", "/auth/link", { form: { token_hash: tokenHash, type: vtype }, origin: "https://evil.example" });
  check("setup link POST from another origin is refused", r.status === 303 && loc(r) === "/login?error=origin" && jar.auth().length === 0);
  r = await call(jar, "POST", "/auth/link", { form: { token_hash: tokenHash, type: vtype }, origin: "null", site: "cross-site" });
  check("'Origin: null' from a cross-site page is refused", r.status === 303 && loc(r) === "/login?error=origin" && jar.auth().length === 0);
  r = await call(jar, "POST", "/auth/link", { form: { token_hash: tokenHash, type: vtype }, origin: "" });
  check("a POST with neither Origin nor Sec-Fetch-Site is refused", r.status === 303 && loc(r) === "/login?error=origin" && jar.auth().length === 0);
  // What a browser sends for a plain form post under Referrer-Policy: no-referrer.
  r = await call(jar, "POST", "/auth/link", { form: { token_hash: tokenHash, type: vtype }, origin: "null", site: "same-origin" });
  check("Continue redeems the link and opens /setup", r.status === 303 && loc(r) === "/setup" && jar.auth().length > 0, loc(r));
  const flags = jar.flags.get(jar.auth()[0]) ?? [];
  check("session cookie is httpOnly and SameSite=Lax", flags.includes("httponly") && flags.includes("samesite=lax"), flags.join(";"));

  r = await call(jar, "GET", "/");
  check("before a password is set, pages send you to /setup", r.status === 307 && loc(r) === "/setup", loc(r));
  r = await call(jar, "GET", "/setup");
  check("setup step 1 asks for a password", r.status === 200 && r.text.includes("Create a password"));

  // 3. Password
  r = await call(jar, "POST", "/auth/password", { form: { password: "short1", confirm: "short1", return_to: "setup" }, json: true });
  check("too-short password rejected in place", r.status === 400 && r.data?.error === "short", JSON.stringify(r.data));
  r = await call(jar, "POST", "/auth/password", { form: { password: PASSWORD, confirm: PASSWORD + "x", return_to: "setup" }, json: true });
  check("mismatched confirmation rejected", r.status === 400 && r.data?.error === "mismatch", JSON.stringify(r.data));
  r = await call(jar, "POST", "/auth/password", { form: { password: PASSWORD, confirm: PASSWORD, return_to: "setup" }, json: true });
  check("password saved; next is the authenticator step", r.status === 200 && r.data?.redirect === "/setup?step=mfa", JSON.stringify(r.data));

  // 4. Enroll authenticator
  r = await call(jar, "GET", "/");
  check("without a code, pages send you to /login/verify", r.status === 307 && loc(r).startsWith("/login/verify"), loc(r));
  r = await call(jar, "GET", "/setup?step=mfa");
  const secret = (r.text.match(/data-testid="totp-secret"[^>]*>([^<]+)</)?.[1] ?? "").replace(/\s+/g, "");
  const factorId = r.text.match(/name="factor_id" value="([^"]+)"/)?.[1] ?? "";
  check("setup step 2 shows a QR code, setup key and factor", r.status === 200 && r.text.includes("data:image/svg+xml") && secret.length >= 16 && !!factorId);
  const key = base32(secret);
  const wrong = String((Number(totp(key)) + 1) % 1_000_000).padStart(6, "0");
  r = await call(jar, "POST", "/auth/mfa/verify", { form: { factor_id: factorId, code: wrong, mode: "setup" }, json: true });
  check("wrong code is rejected in place", r.status === 400 && r.data?.error === "code", JSON.stringify(r.data));
  let usedAt = Date.now();
  r = await call(jar, "POST", "/auth/mfa/verify", { form: { factor_id: factorId, code: totp(key, usedAt), mode: "setup" }, json: true });
  check("correct code turns on two-step verification", r.status === 200 && r.data?.redirect === "/", JSON.stringify(r.data));

  // 5. Inside the app
  r = await call(jar, "GET", "/");
  check("protected page loads after setup", r.status === 200, String(r.status));
  r = await call(jar, "GET", "/api/export/tasks.json");
  check("API works when signed in", r.status === 200 && Array.isArray(r.data), String(r.status));
  r = await call(jar, "GET", "/account");
  check("account page shows two-step verification on", r.status === 200 && r.text.includes("Two-step verification") && r.text.includes(">On<"));

  // 6. Sign out, sign back in
  r = await call(jar, "POST", "/auth/signout", { form: {}, origin: "null", site: "same-origin" });
  check("sign out (plain form post, as a browser sends it)", r.status === 303 && loc(r).startsWith("/login") && jar.auth().length === 0, loc(r));
  r = await call(jar, "GET", "/");
  check("signed out again: redirected to /login", r.status === 307 && loc(r).startsWith("/login"));
  r = await call(jar, "POST", "/auth/login", { form: { email: ALLOWED_EMAIL, password: PASSWORD + "nope" }, json: true });
  check("wrong password rejected", r.status === 400 && r.data?.error === "invalid", JSON.stringify(r.data));
  r = await call(jar, "POST", "/auth/login", { form: { email: ALLOWED_EMAIL.toUpperCase(), password: PASSWORD }, json: true, origin: "https://evil.example" });
  check("sign-in from another origin refused", r.status === 400 && r.data?.error === "origin");
  r = await call(jar, "POST", "/auth/login", { form: { email: ALLOWED_EMAIL.toUpperCase(), password: PASSWORD, next: "/tasks" }, json: true });
  check("password accepted; next is the code", r.status === 200 && r.data?.redirect === "/login/verify?next=%2Ftasks", JSON.stringify(r.data));
  r = await call(jar, "GET", "/tasks");
  check("password alone does not open pages", r.status === 307 && loc(r).startsWith("/login/verify"), loc(r));
  r = await call(jar, "GET", "/api/export/tasks.json");
  check("password alone does not open the API", r.status === 401, String(r.status));
  r = await call(jar, "GET", "/login/verify?next=%2Ftasks");
  const loginFactor = r.text.match(/name="factor_id" value="([^"]+)"/)?.[1] ?? "";
  check("verify page asks for the code (no new QR)", r.status === 200 && loginFactor === factorId && !r.text.includes("data:image/svg+xml"));
  r = await call(jar, "POST", "/auth/mfa/verify", { form: { factor_id: loginFactor, code: wrong, mode: "login", next: "/tasks" }, json: true });
  check("wrong code rejected at sign-in", r.status === 400 && r.data?.error === "code");
  await nextWindow(usedAt);
  usedAt = Date.now();
  r = await call(jar, "POST", "/auth/mfa/verify", { form: { factor_id: loginFactor, code: totp(key, usedAt), mode: "login", next: "/tasks" }, json: true });
  check("correct code completes sign-in and returns to the page asked for", r.status === 200 && r.data?.redirect === "/tasks", JSON.stringify(r.data));
  r = await call(jar, "GET", "/tasks");
  check("page loads after sign-in", r.status === 200, String(r.status));
  r = await call(jar, "POST", "/auth/link", { form: { token_hash: tokenHash, type: vtype } });
  check("a setup link works only once", r.status === 303 && loc(r) === "/login?error=link", loc(r));

  // 7. Account page: replace authenticator, change password, sign out everywhere
  r = await call(jar, "GET", "/account/authenticator");
  const secret2 = (r.text.match(/data-testid="totp-secret"[^>]*>([^<]+)</)?.[1] ?? "").replace(/\s+/g, "");
  const factor2 = r.text.match(/name="factor_id" value="([^"]+)"/)?.[1] ?? "";
  check("replace authenticator shows a new QR code", r.status === 200 && !!secret2 && factor2 && factor2 !== factorId);
  const key2 = base32(secret2);
  r = await call(jar, "POST", "/auth/mfa/verify", { form: { factor_id: factor2, code: totp(key), mode: "replace" }, json: true });
  check("old app's code does not confirm the new authenticator", r.status === 400 && r.data?.error === "code");
  r = await call(jar, "POST", "/auth/mfa/verify", { form: { factor_id: factor2, code: totp(key2), mode: "replace" }, json: true });
  check("new authenticator confirmed", r.status === 200 && r.data?.redirect === "/account?saved=authenticator", JSON.stringify(r.data));
  const { data: users } = await admin.listUsers({ page: 1, perPage: 200 });
  const me = users.users.find((u) => (u.email ?? "").toLowerCase() === ALLOWED_EMAIL);
  const { data: fl } = await admin.mfa.listFactors({ userId: me?.id ?? "" });
  const verified = (fl?.factors ?? []).filter((f) => f.status === "verified").map((f) => f.id);
  check(
    "old authenticator removed, new one kept",
    verified.length === 1 && verified[0] === factor2,
    `verified=${verified.length} new=${verified[0] === factor2} user=${!!me}`,
  );
  const PASSWORD2 = `${PASSWORD}-v2`;
  r = await call(jar, "POST", "/auth/password", { form: { password: PASSWORD2, confirm: PASSWORD2, return_to: "account" }, json: true });
  check("password changed from the account page", r.status === 200 && r.data?.redirect === "/account?saved=password", JSON.stringify(r.data));
  const other = new Jar();
  r = await call(other, "POST", "/auth/login", { form: { email: ALLOWED_EMAIL, password: PASSWORD }, json: true });
  check("old password no longer works", r.status === 400 && r.data?.error === "invalid");
  r = await call(other, "POST", "/auth/login", { form: { email: ALLOWED_EMAIL, password: PASSWORD2 }, json: true });
  check("new password works (second browser)", r.status === 200 && other.auth().length > 0);
  r = await call(jar, "POST", "/auth/signout", { form: { scope: "global" } });
  check("sign out everywhere", r.status === 303 && loc(r) === "/login?notice=signed_out_all" && jar.auth().length === 0, loc(r));
  await new Promise((res) => setTimeout(res, 1500));
  r = await call(other, "GET", "/login/verify");
  check("other browser's session ended too", r.status === 307 && loc(r).startsWith("/login"), `${r.status} ${loc(r)}`);

  // 8. Admin reset (lost phone): same steps as `auth-admin.mjs reset`
  for (const f of (await admin.mfa.listFactors({ userId: me.id })).data?.factors ?? []) await admin.mfa.deleteFactor({ userId: me.id, id: f.id });
  await admin.updateUserById(me.id, { password: `${crypto.randomBytes(24).toString("base64url")}a1` });
  const { data: rl, error: rle } = await admin.generateLink({ type: "recovery", email: ALLOWED_EMAIL });
  if (rle) throw rle;
  const rj = new Jar();
  r = await call(rj, "POST", "/auth/login", { form: { email: ALLOWED_EMAIL, password: PASSWORD2 }, json: true });
  check("after a reset the old password is gone", r.status === 400 && r.data?.error === "invalid");
  r = await call(rj, "POST", "/auth/link", { form: { token_hash: rl.properties.hashed_token, type: rl.properties.verification_type || "recovery" } });
  check("reset link opens setup", r.status === 303 && loc(r) === "/setup", loc(r));
  r = await call(rj, "GET", "/login/verify");
  check("reset session cannot skip the new password", r.status === 307 && loc(r) === "/setup", `${r.status} ${loc(r)}`);
  const PASSWORD3 = `${PASSWORD}-v3`;
  r = await call(rj, "POST", "/auth/password", { form: { password: PASSWORD3, confirm: PASSWORD3, return_to: "setup" }, json: true });
  check("reset: new password saved", r.status === 200 && r.data?.redirect === "/setup?step=mfa", JSON.stringify(r.data));
  r = await call(rj, "GET", "/setup?step=mfa");
  const secret3 = (r.text.match(/data-testid="totp-secret"[^>]*>([^<]+)</)?.[1] ?? "").replace(/\s+/g, "");
  const factor3 = r.text.match(/name="factor_id" value="([^"]+)"/)?.[1] ?? "";
  check("reset: asks to connect a new authenticator", r.status === 200 && !!secret3 && !!factor3);
  r = await call(rj, "POST", "/auth/mfa/verify", { form: { factor_id: factor3, code: totp(base32(secret3)), mode: "setup" }, json: true });
  check("reset: new authenticator works", r.status === 200 && r.data?.redirect === "/", JSON.stringify(r.data));
  r = await call(rj, "GET", "/");
  check("reset: back in the app", r.status === 200, String(r.status));

  // 9. Authenticated but not allowlisted
  const { error: ce } = await admin.createUser({ email: DENIED_EMAIL, password: PASSWORD, email_confirm: true });
  if (ce) throw ce;
  const dj = new Jar();
  r = await call(dj, "POST", "/auth/login", { form: { email: DENIED_EMAIL, password: PASSWORD }, json: true });
  check("non-allowlisted account cannot sign in (same message as a wrong password)", r.status === 400 && r.data?.error === "invalid");
  // Build real Supabase sessions for that account outside the app and present their cookies.
  const outside = async () => {
    const j = new Jar();
    const ssr = createServerClient(URL_, PUB, {
      cookies: {
        getAll: () => [...j.c].map(([name, value]) => ({ name, value })),
        setAll: (list) => list.forEach(({ name, value }) => (value ? j.c.set(name, value) : j.c.delete(name))),
      },
    });
    const { error } = await ssr.auth.signInWithPassword({ email: DENIED_EMAIL, password: PASSWORD });
    if (error) throw error;
    return j;
  };
  let sjar = await outside();
  r = await call(sjar, "GET", "/");
  check("non-allowlisted session is signed out and refused", r.status === 307 && loc(r) === "/login?error=denied" && sjar.auth().length === 0, loc(r));
  sjar = await outside();
  r = await call(sjar, "GET", "/api/export/tasks.json");
  check("non-allowlisted session gets 401 from the API", r.status === 401, String(r.status));
} catch (e) {
  check("unexpected error", false, e?.message ?? String(e));
} finally {
  await removeUser(ALLOWED_EMAIL);
  await removeUser(DENIED_EMAIL);
  const left = (await exists(ALLOWED_EMAIL)) || (await exists(DENIED_EMAIL));
  check("test accounts deleted", !left);
}

const failed = results.filter((x) => !x.ok);
console.log(`\n${results.length - failed.length}/${results.length} checks passed`);
process.exit(failed.length ? 1 : 0);
