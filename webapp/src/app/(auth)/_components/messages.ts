/** Every sign-in message in one place. Wording never reveals whether an account exists. */
export const ERRORS: Record<string, string> = {
  invalid: "Incorrect email or password.",
  denied: "This account does not have access to the MedAgentBench workspace.",
  rate: "Too many attempts. Wait a few minutes, then try again.",
  code: "That code did not work. Enter the current 6-digit code from your authenticator app.",
  link: "This setup link is invalid, expired or already used. Ask the study lead for a new one.",
  session: "Your session ended. Sign in again.",
  mismatch: "The two passwords do not match.",
  short: "Use at least 12 characters.",
  long: "Use at most 128 characters.",
  weak: "Use letters and at least one number.",
  same: "Choose a password you have not used for this account before.",
  origin: "That request could not be verified. Reload the page and try again.",
  config: "Sign-in is not configured for this deployment.",
  enroll: "Could not start authenticator setup. Reload the page to try again.",
  failed: "Something went wrong. Try again.",
};

export const NOTICES: Record<string, string> = {
  signed_out: "You are signed out.",
  signed_out_all: "You are signed out on every device.",
  stale: "For security, enter a new code from your authenticator app. It is required every 12 hours.",
};

export const message = (map: Record<string, string>, key: string | undefined) => (key ? map[key] ?? null : null);
