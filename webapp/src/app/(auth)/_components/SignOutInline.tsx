/** "Not you?" escape hatch on the sign-in steps. */
export function SignOutInline({ email }: { email: string }) {
  return (
    <form action="/auth/signout" method="post" className="inline">
      Signed in as <span className="text-fg font-medium">{email}</span>.{" "}
      <button type="submit" className="text-accent font-medium hover:underline cursor-pointer">
        Use a different account
      </button>
    </form>
  );
}
