import { and, desc, eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import { extractionSchema, type ValidationIssue } from "@docustruct/core";
import { auditEvents, db, documents } from "@docustruct/db";
import AppShell from "@/components/AppShell";
import DeleteDocumentButton from "@/components/DeleteDocumentButton";
import ProcessingStatus from "@/components/ProcessingStatus";
import { requireCurrentUser } from "@/lib/auth";
import { formatDateTime } from "@/lib/dates";
import ReviewForm from "./ReviewForm";

export default async function DocumentPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireCurrentUser();
  const { id } = await params;
  const [document] = await db
    .select()
    .from(documents)
    .where(and(eq(documents.id, id), eq(documents.organizationId, user.organizationId)))
    .limit(1);

  if (!document) notFound();

  const fileUrl = `/api/documents/${document.id}/file`;
  const audit = await db
    .select()
    .from(auditEvents)
    .where(and(eq(auditEvents.organizationId, user.organizationId), eq(auditEvents.documentId, document.id)))
    .orderBy(desc(auditEvents.createdAt))
    .limit(20);

  const extraction = document.extraction ? extractionSchema.safeParse(document.extraction) : null;

  return (
    <AppShell>
      <div className="container grid gap-5">
        <section className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="text-2xl font-black">{document.originalName}</h1>
            <p className="mt-1 text-sm text-[var(--muted)]">
              {document.type} · {document.mimeType} · {(document.sizeBytes / 1024).toFixed(1)} KB
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span className={`badge status-${document.status}`}>{document.status}</span>
            <DeleteDocumentButton documentId={document.id} documentName={document.originalName} />
          </div>
        </section>

        <section className="grid gap-5 xl:grid-cols-[minmax(360px,1fr)_minmax(460px,1fr)]">
          <div className="panel overflow-hidden">
            <div className="border-b border-[var(--line)] p-3 font-bold">Documento original</div>
            <object data={fileUrl} type={document.mimeType} className="h-[760px] w-full bg-white/5">
              <a className="btn secondary m-4" href={fileUrl} target="_blank">
                Abrir documento
              </a>
            </object>
          </div>

          <div className="grid gap-5">
            <ProcessingStatus
              documentId={document.id}
              status={document.status}
              processingError={document.processingError}
              updatedAt={document.updatedAt.toISOString()}
            />
            <ReviewForm
              documentId={document.id}
              documentType={document.type}
              status={document.status}
              extraction={extraction?.success ? extraction.data : null}
              validationIssues={(document.validationIssues as ValidationIssue[]) ?? []}
            />
            <div className="panel p-4">
              <h2 className="font-black">Auditoria</h2>
              <div className="mt-3 grid gap-3">
                {audit.map((event) => (
                  <div key={event.id} className="border-b border-[var(--line)] pb-3 text-sm last:border-0">
                    <p className="font-bold">{event.action}</p>
                    <p className="text-[var(--muted)]" suppressHydrationWarning>
                      {formatDateTime(event.createdAt)}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>
      </div>
    </AppShell>
  );
}
