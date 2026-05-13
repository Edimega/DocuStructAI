import { eq, sql } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db, documents } from "@docustruct/db";
import { jsonError } from "@/lib/api";
import { getCurrentUser } from "@/lib/auth";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return jsonError("No autenticado.", 401);

  const byType = await db
    .select({
      type: documents.type,
      total: sql<number>`count(*)::int`,
      approved: sql<number>`count(*) filter (where status = 'approved')::int`,
      needsReview: sql<number>`count(*) filter (where status = 'needs_review')::int`
    })
    .from(documents)
    .where(eq(documents.organizationId, user.organizationId))
    .groupBy(documents.type);

  return NextResponse.json({ byType });
}
