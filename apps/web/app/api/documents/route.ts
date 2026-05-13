import { randomUUID } from "node:crypto";
import { fileTypeFromBuffer } from "file-type";
import { and, desc, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import {
  assertSafeUpload,
  documentTypeSchema,
  sanitizeFilename,
  schemaVersions
} from "@docustruct/core";
import { auditEvents, db, documents } from "@docustruct/db";
import { putPrivateObject } from "@docustruct/storage";
import { jsonError, toPublicError } from "@/lib/api";
import { getCurrentUser } from "@/lib/auth";
import { getDocumentQueue } from "@/lib/queue";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return jsonError("No autenticado.", 401);

  const rows = await db
    .select()
    .from(documents)
    .where(eq(documents.organizationId, user.organizationId))
    .orderBy(desc(documents.createdAt))
    .limit(100);

  return NextResponse.json({ documents: rows });
}

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return jsonError("No autenticado.", 401);

  try {
    const form = await request.formData();
    const file = form.get("file");
    const type = documentTypeSchema.parse(form.get("documentType"));
    if (!(file instanceof File)) throw new Error("Archivo requerido.");

    const buffer = Buffer.from(await file.arrayBuffer());
    const detected = await fileTypeFromBuffer(buffer);
    const maxBytes = Number(process.env.MAX_UPLOAD_BYTES ?? 10 * 1024 * 1024);
    assertSafeUpload({
      originalName: file.name,
      detectedMime: detected?.mime,
      size: buffer.length,
      maxBytes
    });

    const originalName = sanitizeFilename(file.name);
    const storageKey = `${user.organizationId}/${randomUUID()}-${originalName}`;
    await putPrivateObject({
      key: storageKey,
      body: buffer,
      contentType: detected?.mime ?? "application/octet-stream",
      metadata: {
        originalName,
        uploadedBy: user.id
      }
    });

    const [document] = await db
      .insert(documents)
      .values({
        organizationId: user.organizationId,
        uploadedById: user.id,
        type,
        status: "uploaded",
        originalName,
        storageKey,
        mimeType: detected?.mime ?? file.type,
        sizeBytes: buffer.length,
        schemaVersion: schemaVersions[type]
      })
      .returning();

    await db.insert(auditEvents).values({
      organizationId: user.organizationId,
      userId: user.id,
      documentId: document.id,
      action: "document.uploaded",
      metadata: { mimeType: document.mimeType, sizeBytes: document.sizeBytes }
    });

    await getDocumentQueue().add(
      "process-document",
      { documentId: document.id },
      {
        attempts: 3,
        backoff: { type: "exponential", delay: 5000 },
        removeOnComplete: 100,
        removeOnFail: 100
      }
    );

    return NextResponse.json({ document });
  } catch (error) {
    return jsonError(toPublicError(error), 400);
  }
}
