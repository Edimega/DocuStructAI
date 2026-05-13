import { and, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { extractionSchema, extractionToCsv, extractionToPlainObject } from "@docustruct/core";
import { auditEvents, db, documents } from "@docustruct/db";
import { jsonError } from "@/lib/api";
import { getCurrentUser } from "@/lib/auth";

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) return jsonError("No autenticado.", 401);

  const { id } = await params;
  const format = new URL(request.url).searchParams.get("format") ?? "json";
  const [document] = await db
    .select()
    .from(documents)
    .where(and(eq(documents.id, id), eq(documents.organizationId, user.organizationId)))
    .limit(1);

  if (!document) return jsonError("Documento no encontrado.", 404);
  if (document.status !== "approved") return jsonError("Solo se exportan documentos aprobados.", 409);
  if (!document.extraction) return jsonError("El documento no tiene extraccion.", 409);

  const extraction = extractionSchema.parse(document.extraction);
  await db.insert(auditEvents).values({
    organizationId: user.organizationId,
    userId: user.id,
    documentId: id,
    action: "document.exported",
    metadata: { format }
  });

  if (format === "csv") {
    return new NextResponse(extractionToCsv(document.type, extraction), {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="${document.id}.csv"`
      }
    });
  }

  return NextResponse.json({
    documentId: document.id,
    documentType: document.type,
    schemaVersion: extraction.schemaVersion,
    data: extractionToPlainObject(document.type, extraction)
  });
}
