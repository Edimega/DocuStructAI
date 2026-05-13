import { and, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db, documents } from "@docustruct/db";
import { getPrivateObjectBuffer } from "@docustruct/storage";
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

  const file = await getPrivateObjectBuffer(document.storageKey);
  return new NextResponse(new Uint8Array(file), {
    headers: {
      "Content-Type": document.mimeType,
      "Content-Disposition": `inline; filename="${encodeURIComponent(document.originalName)}"`,
      "Cache-Control": "private, max-age=60"
    }
  });
}
