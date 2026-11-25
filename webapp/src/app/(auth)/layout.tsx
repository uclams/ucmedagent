export const dynamic = "force-dynamic";

/** Sign-in pages: no app chrome, a single centered card. */
export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return <main className="min-h-[calc(100vh-28px)] flex flex-col items-center justify-center px-4 py-12">{children}</main>;
}
