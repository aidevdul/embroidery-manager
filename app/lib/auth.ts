import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { prisma } from "@/app/lib/prisma";
import { can, type Permission } from "@/app/lib/permissions";
import {
  createSessionToken,
  readSessionToken,
  SESSION_COOKIE_NAME,
  SESSION_MAX_AGE_SECONDS,
  type SessionUser,
} from "@/app/lib/session";

export async function getCurrentUser() {
  const cookieStore = await cookies();
  const session = readSessionToken(cookieStore.get(SESSION_COOKIE_NAME)?.value);

  if (!session) {
    return null;
  }

  const user = await prisma.user.findUnique({
    select: {
      email: true,
      id: true,
      isActive: true,
      name: true,
      role: true,
    },
    where: { id: session.id },
  });

  if (!user?.isActive) {
    return null;
  }

  return {
    email: user.email,
    exp: session.exp,
    id: user.id,
    name: user.name,
    role: user.role,
  } satisfies SessionUser;
}

export async function requireUser() {
  const user = await getCurrentUser();

  if (!user) {
    redirect("/login");
  }

  return user;
}

export async function requirePermission(permission: Permission) {
  const user = await requireUser();

  if (!can(user.role, permission)) {
    throw new Error("You do not have permission to perform this action.");
  }

  return user;
}

export async function setSessionCookie(user: {
  email: string;
  id: string;
  name: string;
  role: SessionUser["role"];
}) {
  const cookieStore = await cookies();

  cookieStore.set(SESSION_COOKIE_NAME, createSessionToken(user), {
    httpOnly: true,
    maxAge: SESSION_MAX_AGE_SECONDS,
    path: "/",
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
  });
}

export async function clearSessionCookie() {
  const cookieStore = await cookies();

  cookieStore.delete(SESSION_COOKIE_NAME);
}
