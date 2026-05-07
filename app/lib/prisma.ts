import { Buffer } from "node:buffer";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@/app/generated/prisma/client";

const globalForPrisma = globalThis as unknown as {
  prisma?: PrismaClient;
};

function getConnectionString() {
  const databaseUrl = process.env.DATABASE_URL;

  if (!databaseUrl) {
    throw new Error("DATABASE_URL is not set");
  }

  if (!databaseUrl.startsWith("prisma+postgres://")) {
    return databaseUrl;
  }

  const apiKey = new URL(databaseUrl).searchParams.get("api_key");

  if (!apiKey) {
    return databaseUrl;
  }

  try {
    const payload = JSON.parse(
      Buffer.from(apiKey, "base64url").toString("utf8"),
    ) as { databaseUrl?: string };

    return payload.databaseUrl ?? databaseUrl;
  } catch {
    return databaseUrl;
  }
}

const adapter = new PrismaPg(getConnectionString());

export const prisma =
  globalForPrisma.prisma ?? new PrismaClient({ adapter });

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}
