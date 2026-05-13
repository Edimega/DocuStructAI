import { and, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db, documents } from "@docustruct/db";
import { deletePrivateObject } from "@docustruct/storage";
import { jsonError } from "@/lib/api";
import { getCurrentUser } from "@/lib/auth";

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) return jsonError("No autenticado.", 401);

  const { id } = await params;
  const [document] = await db
    .select()
    .from(documents)
    .where(and(eq(documents.id, id), eq(documents.organizationId, user.organizationId)))
    .limit(1);

  if (!document) return jsonError("Documento no encontrado.", 404);
  return NextResponse.json({ document, fileUrl: `/api/documents/${document.id}/file` });
}

export async function DELETE(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) return jsonError("No autenticado.", 401);

  const { id } = await params;
  const [document] = await db
    .select()
    .from(documents)
    .where(and(eq(documents.id, id), eq(documents.organizationId, user.organizationId)))
    .limit(1);

  if (!document) return jsonError("Documento no encontrado.", 404);

  await deletePrivateObject(document.storageKey);
  await db.delete(documents).where(and(eq(documents.id, id), eq(documents.organizationId, user.organizationId)));

  return NextResponse.json({ ok: true });
}
