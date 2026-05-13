import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db, users } from "@docustruct/db";
import { setSessionCookie } from "@/lib/auth";
import { jsonError } from "@/lib/api";

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1)
});

export async function POST(request: Request) {
  const input = loginSchema.safeParse(await request.json());
  if (!input.success) return jsonError("Credenciales invalidas.", 401);

  const [user] = await db.select().from(users).where(eq(users.email, input.data.email.toLowerCase())).limit(1);
  if (!user) return jsonError("Credenciales invalidas.", 401);

  const passwordMatches = await bcrypt.compare(input.data.password, user.passwordHash);
  if (!passwordMatches) return jsonError("Credenciales invalidas.", 401);

  await setSessionCookie({
    userId: user.id,
    organizationId: user.organizationId
  });

  return NextResponse.json({ ok: true });
}
