#!/usr/bin/env node
/**
 * Manage study-team sign-in accounts (Supabase Auth). Never sends email: it prints a one-time setup link that you
 * share with the person yourself (Slack, Teams, text).
 *
 *   pnpm auth:admin invite <email>    create the account (or re-issue a setup link) and print the link
 *   pnpm auth:admin reset <email>     remove their authenticator, scramble the password, print a new setup link
 *   pnpm auth:admin list              accounts, confirmation, authenticators, last sign-in
 *   pnpm auth:admin delete <email> --yes
 *
 * Needs NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SECRET_KEY (sb_secret_…), ALLOWED_EMAILS and APP_URL, read from the
 * environment or webapp/.env.local. Optional SUPABASE_ACCESS_TOKEN lets it report the link lifetime.
 */
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createClient } from "@supabase/supabase-js";

const here = path.dirname(fileURLToPath(import.meta.url));

function loadEnvFile(file) {
  if (!fs.existsSync(file)) return;
  for (const raw of fs.readFileSync(file, "utf8").split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith("#")) continue;
    const m = line.match(/^([A-Za-z0-9_]+)\s*=\s*(.*)$/);
    if (m && process.env[m[1]] === undefined) process.env[m[1]] = m[2].replace(/^(['"])(.*)\1$/, "$2");
  }
}
loadEnvFile(path.join(here, "..", ".env.local"));

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL || "";
const SECRET = process.env.SUPABASE_SECRET_KEY || "";
const APP_URL = (process.env.APP_URL || "https://ucmedagent.com").replace(/\/+$/, "");
const ALLOWED = new Set((process.env.ALLOWED_EMAILS || "").split(",").map((s) => s.trim().toLowerCase()).filter(Boolean));

function die(msg) {
  console.error(`auth-admin: ${msg}`);
  process.exit(1);
}

if (!SUPABASE_URL || !SECRET) die("set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SECRET_KEY (environment or webapp/.env.local)");
if (!SECRET.startsWith("sb_secret_")) die("SUPABASE_SECRET_KEY must be a secret API key (sb_secret_…)");

const admin = createClient(SUPABASE_URL, SECRET, { auth: { autoRefreshToken: false, persistSession: false } }).auth.admin;

async function findUser(email) {
  for (let page = 1; page < 50; page++) {
    const { data, error } = await admin.listUsers({ page, perPage: 200 });
    if (error) die(`listUsers: ${error.message}`);
    const hit = data.users.find((u) => (u.email ?? "").toLowerCase() === email);
    if (hit) return hit;
    if (data.users.length < 200) return null;
  }
  return null;
}

async function allUsers() {
  const out = [];
  for (let page = 1; page < 50; page++) {
    const { data, error } = await admin.listUsers({ page, perPage: 200 });
    if (error) die(`listUsers: ${error.message}`);
    out.push(...data.users);
    if (data.users.length < 200) break;
  }
  return out;
}

async function linkLifetime() {
  const token = process.env.SUPABASE_ACCESS_TOKEN;
  const ref = new URL(SUPABASE_URL).hostname.split(".")[0];
  if (!token) return null;
  try {
    const r = await fetch(`https://api.supabase.com/v1/projects/${ref}/config/auth`, { headers: { Authorization: `Bearer ${token}` } });
    if (!r.ok) return null;
    const c = await r.json();
    return Number(c.mailer_otp_exp) || null;
  } catch {
    return null;
  }
}

async function printLink(type, email) {
  const { data, error } = await admin.generateLink({ type, email });
  if (error) return error;
  const tokenHash = data.properties?.hashed_token;
  if (!tokenHash) die("Supabase did not return a token");
  const verifyType = data.properties?.verification_type || type;
  const url = `${APP_URL}/auth/confirm?token_hash=${encodeURIComponent(tokenHash)}&type=${encodeURIComponent(verifyType)}&next=%2Fsetup`;
  const secs = await linkLifetime();
  console.log(`\nSetup link for ${email}:\n\n  ${url}\n`);
  console.log(
    secs
      ? `Single use. Expires ${new Date(Date.now() + secs * 1000).toISOString()} (${Math.round(secs / 3600)} h).`
      : "Single use. Expires after the project's email-link lifetime (24 h once supabase-auth-config.mjs --apply has run; 1 h by default).",
  );
  console.log("Share it privately; anyone with the link can finish setting up this account.\n");
  return null;
}

function requireAllowed(email) {
  if (!email || !email.includes("@")) die("give an email address");
  if (!ALLOWED.has(email)) die(`${email} is not in ALLOWED_EMAILS; add it there (and to the Vercel setting) first`);
}

const [cmd, rawEmail, ...rest] = process.argv.slice(2);
const email = (rawEmail ?? "").trim().toLowerCase();

switch (cmd) {
  case "invite": {
    requireAllowed(email);
    const existing = await findUser(email);
    if (!existing) {
      const err = await printLink("invite", email);
      if (err) die(`invite: ${err.message}`);
    } else {
      console.log(`${email} already has an account; issuing a setup link that lets them choose a password.`);
      const err = await printLink(existing.email_confirmed_at ? "recovery" : "invite", email);
      if (err) {
        const again = await printLink("recovery", email);
        if (again) die(`link: ${again.message}`);
      }
    }
    break;
  }
  case "reset": {
    requireAllowed(email);
    const user = await findUser(email);
    if (!user) die(`no account for ${email}; use invite`);
    const { data: factors, error: fe } = await admin.mfa.listFactors({ userId: user.id });
    if (fe) die(`listFactors: ${fe.message}`);
    for (const f of factors?.factors ?? []) {
      const { error } = await admin.mfa.deleteFactor({ userId: user.id, id: f.id });
      if (error) die(`deleteFactor: ${error.message}`);
    }
    // Scramble the password so only the holder of the new link can sign in again.
    const scrambled = `${crypto.randomBytes(24).toString("base64url")}a1`;
    const { error: ue } = await admin.updateUserById(user.id, { password: scrambled });
    if (ue) die(`updateUser: ${ue.message}`);
    console.log(`Removed ${factors?.factors?.length ?? 0} authenticator(s) and reset the password for ${email}.`);
    const err = await printLink("recovery", email);
    if (err) die(`link: ${err.message}`);
    break;
  }
  case "list": {
    const users = await allUsers();
    const rows = [];
    for (const u of users) {
      // listUsers does not include MFA factors; ask for them per user.
      const { data: fl } = await admin.mfa.listFactors({ userId: u.id });
      rows.push({
        email: u.email ?? "",
        allowlisted: ALLOWED.has((u.email ?? "").toLowerCase()) ? "yes" : "NO",
        confirmed: u.email_confirmed_at ? "yes" : "no",
        authenticators: String((fl?.factors ?? []).filter((f) => f.status === "verified").length),
        last_sign_in: u.last_sign_in_at ? `${u.last_sign_in_at.slice(0, 16).replace("T", " ")} UTC` : "never",
      });
    }
    if (!rows.length) console.log("No accounts yet.");
    else console.table(rows);
    const missing = [...ALLOWED].filter((e) => !users.some((u) => (u.email ?? "").toLowerCase() === e));
    if (missing.length) console.log(`Allowlisted without an account: ${missing.join(", ")}`);
    break;
  }
  case "delete": {
    if (!email) die("give an email address");
    if (!rest.includes("--yes")) die(`this permanently deletes ${email}; re-run with --yes`);
    const user = await findUser(email);
    if (!user) die(`no account for ${email}`);
    const { error } = await admin.deleteUser(user.id);
    if (error) die(`deleteUser: ${error.message}`);
    console.log(`Deleted ${email}.`);
    break;
  }
  default:
    console.log("usage: pnpm auth:admin invite|reset <email> | list | delete <email> --yes");
    process.exit(cmd ? 1 : 0);
}
