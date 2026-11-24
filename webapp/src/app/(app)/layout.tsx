import Nav from "@/components/Nav";
import { requireUser } from "@/lib/session";

export const dynamic = "force-dynamic";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const email = await requireUser();
  return (
    <>
      <Nav email={email} />
      <main className="mx-auto max-w-[1560px] px-4 py-4">{children}</main>
    </>
  );
}
