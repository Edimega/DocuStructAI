import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { db, organizations, users } from "@docustruct/db";
import { setSessionCookie } from "@/lib/auth";
import { jsonError, toPublicError } from "@/lib/api";

const registerSchema = z.object({
  email: z.string().email(),
  name: z.string().min(2).max(120),
  password: z.string().min(10).max(200),
  organizationName: z.string().min(2).max(120)
});

export async function POST(request: Request) {
  try {
    const input = registerSchema.parse(await request.json());
    const passwordHash = await bcrypt.hash(input.password, 12);

    const result = await db.transaction(async (tx) => {
      const [organization] = await tx
        .insert(organizations)
        .values({ name: input.organizationName })
        .returning();
      const [user] = await tx
        .insert(users)
        .values({
          organizationId: organization.id,
          email: input.email.toLowerCase(),
          name: input.name,
          passwordHash
        })
        .returning();
      return { organization, user };
    });

    await setSessionCookie({
      userId: result.user.id,
      organizationId: result.organization.id
    });

    return NextResponse.json({ ok: true });
  } catch (error) {
    return jsonError(toPublicError(error), 400);
  }
}
