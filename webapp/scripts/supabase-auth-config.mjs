#!/usr/bin/env node
/**
 * Shows (default) or applies (--apply) the Supabase Auth settings this app expects:
 * no self sign-up, links back to the site (SITE_URL, default https://ucmedagent.com), 12+ character passwords with
 * letters and digits, 24 h setup links,
 * authenticator-app MFA on, anonymous sign-in off.
 *
 *   SUPABASE_ACCESS_TOKEN=sbp_… node scripts/supabase-auth-config.mjs            # dry run: current vs desired
 *   SUPABASE_ACCESS_TOKEN=sbp_… node scripts/supabase-auth-config.mjs --apply    # PATCH the project
 *
 * The project ref comes from NEXT_PUBLIC_SUPABASE_URL (environment or webapp/.env.local) or SUPABASE_PROJECT_REF.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const envFile = path.join(here, "..", ".env.local");
if (fs.existsSync(envFile)) {
  for (const raw of fs.readFileSync(envFile, "utf8").split(/\r?\n/)) {
    const m = raw.trim().match(/^([A-Za-z0-9_]+)\s*=\s*(.*)$/);
    if (m && !raw.trim().startsWith("#") && process.env[m[1]] === undefined) process.env[m[1]] = m[2].replace(/^(['"])(.*)\1$/, "$2");
  }
}

const token = process.env.SUPABASE_ACCESS_TOKEN;
const url = process.env.NEXT_PUBLIC_SUPABASE_URL || "";
const ref = process.env.SUPABASE_PROJECT_REF || (url ? new URL(url).hostname.split(".")[0] : "");
// The production site (not the local APP_URL used for testing). Override with SITE_URL for another deployment.
const site = (process.env.SITE_URL || "https://ucmedagent.com").replace(/\/+$/, "");

if (!token) {
  console.error("Set SUPABASE_ACCESS_TOKEN (a personal access token from supabase.com/dashboard/account/tokens).");
  process.exit(1);
}
if (!ref) {
  console.error("Set NEXT_PUBLIC_SUPABASE_URL or SUPABASE_PROJECT_REF.");
  process.exit(1);
}

const desired = {
  disable_signup: true,
  site_url: site,
  uri_allow_list: [`${site}/**`, "http://localhost:3000/**"].join(","),
  password_min_length: 12,
  password_required_characters: "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ:0123456789",
  mailer_otp_exp: 86400,
  mfa_totp_enroll_enabled: true,
  mfa_totp_verify_enabled: true,
  external_anonymous_users_enabled: false,
};

const api = `https://api.supabase.com/v1/projects/${ref}/config/auth`;
const headers = { Authorization: `Bearer ${token}`, "Content-Type": "application/json" };

async function current() {
  const r = await fetch(api, { headers });
  if (!r.ok) throw new Error(`GET ${r.status}: ${await r.text()}`);
  return r.json();
}

const show = (v) => (v === null || v === undefined || v === "" ? "(unset)" : JSON.stringify(v));

const before = await current();
const rows = Object.entries(desired).map(([k, v]) => ({ setting: k, current: show(before[k]), desired: show(v), change: before[k] === v ? "" : "yes" }));
console.log(`Supabase Auth settings for project ${ref}`);
console.table(rows);

if (!process.argv.includes("--apply")) {
  console.log("Dry run. Re-run with --apply to change the settings marked 'yes'.");
  process.exit(0);
}

const patch = Object.fromEntries(Object.entries(desired).filter(([k, v]) => before[k] !== v));
if (!Object.keys(patch).length) {
  console.log("Nothing to change.");
  process.exit(0);
}
const r = await fetch(api, { method: "PATCH", headers, body: JSON.stringify(patch) });
if (!r.ok) {
  console.error(`PATCH ${r.status}: ${await r.text()}`);
  process.exit(1);
}
const after = await current();
const bad = Object.entries(desired).filter(([k, v]) => after[k] !== v);
if (bad.length) {
  console.error("Some settings did not take effect:", bad.map(([k]) => k).join(", "));
  process.exit(1);
}
console.log(`Applied ${Object.keys(patch).length} change(s): ${Object.keys(patch).join(", ")}`);
