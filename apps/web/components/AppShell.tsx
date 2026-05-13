import Link from "next/link";
import { requireCurrentUser } from "@/lib/auth";
import LogoutButton from "./LogoutButton";

export default async function AppShell({ children }: { children: React.ReactNode }) {
  const user = await requireCurrentUser();

  return (
    <>
      <header className="border-b border-[var(--line)] bg-[rgba(8,11,16,0.72)] backdrop-blur-xl">
        <div className="container flex items-center justify-between py-4">
          <Link href="/dashboard" className="text-xl font-black">
            DocuStruct AI
          </Link>
          <nav className="flex items-center gap-3 text-sm">
            <Link href="/dashboard">Documentos</Link>
            <Link href="/upload">Subir</Link>
            <span className="text-[var(--muted)]">{user.email}</span>
            <LogoutButton />
          </nav>
        </div>
      </header>
      <main>{children}</main>
    </>
  );
}
