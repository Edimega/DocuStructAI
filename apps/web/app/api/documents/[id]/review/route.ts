import { and, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { z } from "zod";
import { applyFieldCorrections, canApprove, extractionSchema, validateExtraction } from "@docustruct/core";
import { auditEvents, db, documents } from "@docustruct/db";
import { jsonError, toPublicError } from "@/lib/api";
import { getCurrentUser } from "@/lib/auth";

const patchSchema = z.object({
  corrections: z.record(z.string(), z.unknown()).default({}),
  comment: z.string().max(1000).optional()
});

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) return jsonError("No autenticado.", 401);

  try {
    const { id } = await params;
    const input = patchSchema.parse(await request.json());
    const [document] = await db
      .select()
      .from(documents)
      .where(and(eq(documents.id, id), eq(documents.organizationId, user.organizationId)))
      .limit(1);

    if (!document) return jsonError("Documento no encontrado.", 404);
    if (!document.extraction) return jsonError("El documento aun no tiene extraccion.", 409);
    if (document.status === "approved") return jsonError("Un documento aprobado no puede editarse.", 409);

    const extraction = extractionSchema.parse(document.extraction);
    const corrected = applyFieldCorrections(extraction, input.corrections);
    const issues = validateExtraction(document.type, corrected);
    const [updated] = await db
      .update(documents)
      .set({
        extraction: corrected,
        validationIssues: issues,
        status: "needs_review",
        updatedAt: new Date()
      })
      .where(and(eq(documents.id, id), eq(documents.organizationId, user.organizationId)))
      .returning();

    await db.insert(auditEvents).values({
      organizationId: user.organizationId,
      userId: user.id,
      documentId: document.id,
      action: "document.corrected",
      metadata: {
        fields: Object.keys(input.corrections),
        comment: input.comment ?? null
      }
    });

    return NextResponse.json({ document: updated });
  } catch (error) {
    return jsonError(toPublicError(error), 400);
  }
}

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) return jsonError("No autenticado.", 401);

  try {
    const { id } = await params;
    const input = z.object({ action: z.enum(["approve", "reject"]), comment: z.string().max(1000).optional() }).parse(await request.json());
    const [document] = await db
      .select()
      .from(documents)
      .where(and(eq(documents.id, id), eq(documents.organizationId, user.organizationId)))
      .limit(1);

    if (!document) return jsonError("Documento no encontrado.", 404);
    if (!document.extraction) return jsonError("El documento no tiene extraccion.", 409);
    if (document.status === "approved") return jsonError("El documento ya fue aprobado.", 409);

    if (input.action === "reject") {
      const [updated] = await db
        .update(documents)
        .set({ status: "rejected", rejectedAt: new Date(), updatedAt: new Date() })
        .where(and(eq(documents.id, id), eq(documents.organizationId, user.organizationId)))
        .returning();
      await db.insert(auditEvents).values({
        organizationId: user.organizationId,
        userId: user.id,
        documentId: id,
        action: "document.rejected",
        metadata: { comment: input.comment ?? null }
      });
      return NextResponse.json({ document: updated });
    }

    const extraction = extractionSchema.parse(document.extraction);
    if (!canApprove(document.type, extraction)) {
      return jsonError("No se puede aprobar: hay campos requeridos invalidos o faltantes.", 409);
    }

    const [updated] = await db
      .update(documents)
      .set({
        status: "approved",
        approvedById: user.id,
        approvedAt: new Date(),
        updatedAt: new Date()
      })
      .where(and(eq(documents.id, id), eq(documents.organizationId, user.organizationId)))
      .returning();

    await db.insert(auditEvents).values({
      organizationId: user.organizationId,
      userId: user.id,
      documentId: id,
      action: "document.approved",
      metadata: { comment: input.comment ?? null }
    });

    return NextResponse.json({ document: updated });
  } catch (error) {
    return jsonError(toPublicError(error), 400);
  }
}
