import Link from "next/link";
import { desc, eq, sql } from "drizzle-orm";
import { auditEvents, db, documents } from "@docustruct/db";
import AppShell from "@/components/AppShell";
import DashboardPoller from "@/components/DashboardPoller";
import DeleteDocumentButton from "@/components/DeleteDocumentButton";
import { formatDateTime } from "@/lib/dates";
import { requireCurrentUser } from "@/lib/auth";

export default async function DashboardPage() {
  const user = await requireCurrentUser();
  const rows = await db
    .select()
    .from(documents)
    .where(eq(documents.organizationId, user.organizationId))
    .orderBy(desc(documents.createdAt))
    .limit(50);
  const [summary] = await db
    .select({
      total: sql<number>`count(*)::int`,
      approved: sql<number>`count(*) filter (where status = 'approved')::int`,
      needsReview: sql<number>`count(*) filter (where status = 'needs_review')::int`
    })
    .from(documents)
    .where(eq(documents.organizationId, user.organizationId));
  const recentAudit = await db
    .select()
    .from(auditEvents)
    .where(eq(auditEvents.organizationId, user.organizationId))
    .orderBy(desc(auditEvents.createdAt))
    .limit(8);

  return (
    <AppShell>
      <DashboardPoller
        enabled={rows.some((document) =>
          ["uploaded", "extracting_text", "extracting_fields"].includes(document.status)
        )}
      />
      <div className="container grid gap-6">
        <section className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="text-3xl font-black">Documentos</h1>
            <p className="mt-1 text-[var(--muted)]">Procesamiento, revision humana y exportacion trazable.</p>
          </div>
          <Link className="btn" href="/upload">
            Subir documento
          </Link>
        </section>

        <section className="grid gap-4 md:grid-cols-3">
          <div className="panel p-4">
            <p className="text-sm text-[var(--muted)]">Total</p>
            <p className="text-3xl font-black">{summary?.total ?? 0}</p>
          </div>
          <div className="panel p-4">
            <p className="text-sm text-[var(--muted)]">Aprobados</p>
            <p className="text-3xl font-black">{summary?.approved ?? 0}</p>
          </div>
          <div className="panel p-4">
            <p className="text-sm text-[var(--muted)]">Requieren revision</p>
            <p className="text-3xl font-black">{summary?.needsReview ?? 0}</p>
          </div>
        </section>

        <section className="grid gap-5 lg:grid-cols-[1fr_360px]">
          <div className="panel overflow-hidden">
            <table className="w-full border-collapse text-sm">
              <thead className="bg-white/5 text-left">
                <tr>
                  <th className="p-3">Archivo</th>
                  <th className="p-3">Tipo</th>
                  <th className="p-3">Estado</th>
                  <th className="p-3">Fecha</th>
                  <th className="p-3">Acciones</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((document) => (
                  <tr key={document.id} className="border-t border-[var(--line)]">
                    <td className="p-3 font-bold">
                      <Link href={`/documents/${document.id}`}>{document.originalName}</Link>
                    </td>
                    <td className="p-3">{document.type}</td>
                    <td className="p-3">
                      <span className={`badge status-${document.status}`}>{document.status}</span>
                    </td>
                    <td className="p-3" suppressHydrationWarning>
                      {formatDateTime(document.createdAt)}
                    </td>
                    <td className="p-3">
                      <DeleteDocumentButton documentId={document.id} documentName={document.originalName} compact />
                    </td>
                  </tr>
                ))}
                {rows.length === 0 ? (
                  <tr>
                    <td className="p-6 text-center text-[var(--muted)]" colSpan={5}>
                      No hay documentos cargados.
                    </td>
                  </tr>
                ) : null}
              </tbody>
            </table>
          </div>

          <aside className="panel p-4">
            <h2 className="font-black">Auditoria reciente</h2>
            <div className="mt-3 grid gap-3">
              {recentAudit.map((event) => (
                <div key={event.id} className="border-b border-[var(--line)] pb-3 text-sm last:border-0">
                  <p className="font-bold">{event.action}</p>
                  <p className="text-[var(--muted)]" suppressHydrationWarning>
                    {formatDateTime(event.createdAt)}
                  </p>
                </div>
              ))}
              {recentAudit.length === 0 ? <p className="text-sm text-[var(--muted)]">Sin eventos aun.</p> : null}
            </div>
          </aside>
        </section>
      </div>
    </AppShell>
  );
}
