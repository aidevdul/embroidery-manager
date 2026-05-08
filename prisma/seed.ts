import { Buffer } from "node:buffer";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../app/generated/prisma/client.ts";
import { hashPassword } from "../app/lib/password.ts";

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
const prisma = new PrismaClient({ adapter });

const machines = [
  {
    number: 1,
    name: "Embroidery Machine 1",
    model: "15-needle single-head",
    serialNumber: "EMB-001",
  },
  {
    number: 2,
    name: "Embroidery Machine 2",
    model: "15-needle single-head",
    serialNumber: "EMB-002",
  },
  {
    number: 3,
    name: "Embroidery Machine 3",
    model: "15-needle single-head",
    serialNumber: "EMB-003",
  },
  {
    number: 4,
    name: "Embroidery Machine 4",
    model: "12-needle cap driver",
    serialNumber: "EMB-004",
  },
  {
    number: 5,
    name: "Embroidery Machine 5",
    model: "Multi-head production machine",
    serialNumber: "EMB-005",
  },
];

async function main() {
  const ownerEmail = process.env.SEED_OWNER_EMAIL ?? "owner@stitchops.local";
  const ownerPassword = process.env.SEED_OWNER_PASSWORD ?? "owner12345";

  await prisma.user.upsert({
    where: { email: ownerEmail },
    update: {
      isActive: true,
      name: "Owner",
      passwordHash: hashPassword(ownerPassword),
      role: "OWNER",
    },
    create: {
      email: ownerEmail,
      isActive: true,
      name: "Owner",
      passwordHash: hashPassword(ownerPassword),
      role: "OWNER",
    },
  });

  for (const machine of machines) {
    await prisma.machine.upsert({
      where: { number: machine.number },
      update: {
        name: machine.name,
        model: machine.model,
        serialNumber: machine.serialNumber,
        status: "AVAILABLE",
      },
      create: {
        ...machine,
        status: "AVAILABLE",
      },
    });
  }
}

main()
  .then(async () => {
    await prisma.$disconnect();
  })
  .catch(async (error) => {
    console.error(error);
    await prisma.$disconnect();
    process.exit(1);
  });
