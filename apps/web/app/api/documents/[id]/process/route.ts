import { and, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { auditEvents, db, documents } from "@docustruct/db";
import { getDocumentQueue } from "@/lib/queue";
import { jsonError } from "@/lib/api";
import { getCurrentUser } from "@/lib/auth";

const activeStatuses = new Set(["uploaded", "extracting_text", "extracting_fields"]);

export async function POST(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) return jsonError("No autenticado.", 401);

  const { id } = await params;
  const [document] = await db
    .select()
    .from(documents)
    .where(and(eq(documents.id, id), eq(documents.organizationId, user.organizationId)))
    .limit(1);

  if (!document) return jsonError("Documento no encontrado.", 404);
  if (document.status === "approved") return jsonError("Un documento aprobado no se reprocesa.", 409);
  if (activeStatuses.has(document.status)) return jsonError("El documento ya esta en procesamiento.", 409);

  const [updated] = await db
    .update(documents)
    .set({
      status: "uploaded",
      processingError: null,
      extraction: null,
      validationIssues: [],
      updatedAt: new Date()
    })
    .where(and(eq(documents.id, id), eq(documents.organizationId, user.organizationId)))
    .returning();

  await db.insert(auditEvents).values({
    organizationId: user.organizationId,
    userId: user.id,
    documentId: id,
    action: "document.reprocess_requested",
    metadata: {}
  });

  await getDocumentQueue().add(
    "process-document",
    { documentId: id },
    {
      attempts: 3,
      backoff: { type: "exponential", delay: 5000 },
      removeOnComplete: 100,
      removeOnFail: 100
    }
  );

  return NextResponse.json({ document: updated });
}
