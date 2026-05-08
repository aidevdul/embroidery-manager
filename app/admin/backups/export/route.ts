import { getCurrentUser } from "@/app/lib/auth";
import { buildCsv, type CsvValue } from "@/app/lib/csv";
import { can } from "@/app/lib/permissions";
import { prisma } from "@/app/lib/prisma";

export const dynamic = "force-dynamic";

const exportDatasets = ["customers", "orders", "jobs", "inventory"] as const;

type ExportDataset = (typeof exportDatasets)[number];

export async function GET(request: Request) {
  const user = await getCurrentUser();

  if (!user || !can(user.role, "manageBackups")) {
    return new Response("Forbidden", { status: 403 });
  }

  const { searchParams } = new URL(request.url);
  const dataset = searchParams.get("dataset");

  if (!isExportDataset(dataset)) {
    return new Response("Unknown export dataset.", { status: 400 });
  }

  const csv = await exportDataset(dataset);
  const dateStamp = new Date().toISOString().slice(0, 10);

  return new Response(csv, {
    headers: {
      "Content-Disposition": `attachment; filename="stitchops-${dataset}-${dateStamp}.csv"`,
      "Content-Type": "text/csv; charset=utf-8",
    },
  });
}

function isExportDataset(value: string | null): value is ExportDataset {
  return exportDatasets.includes(value as ExportDataset);
}

async function exportDataset(dataset: ExportDataset) {
  if (dataset === "customers") {
    return exportCustomers();
  }

  if (dataset === "orders") {
    return exportOrders();
  }

  if (dataset === "jobs") {
    return exportJobs();
  }

  return exportInventory();
}

async function exportCustomers() {
  const customers = await prisma.customer.findMany({
    include: {
      _count: {
        select: { orders: true },
      },
    },
    orderBy: { createdAt: "desc" },
  });

  return buildCsv([
    [
      "id",
      "name",
      "email",
      "phone",
      "company",
      "address",
      "notes",
      "orders",
      "createdAt",
      "updatedAt",
    ],
    ...customers.map((customer) => [
      customer.id,
      customer.name,
      customer.email,
      customer.phone,
      customer.company,
      customer.address,
      customer.notes,
      customer._count.orders,
      customer.createdAt,
      customer.updatedAt,
    ]),
  ]);
}

async function exportOrders() {
  const orders = await prisma.order.findMany({
    include: {
      customer: true,
      _count: {
        select: { jobs: true, payments: true },
      },
    },
    orderBy: { createdAt: "desc" },
  });

  return buildCsv([
    [
      "id",
      "orderNumber",
      "title",
      "description",
      "customerName",
      "customerEmail",
      "status",
      "dueDate",
      "totalAmount",
      "jobs",
      "payments",
      "createdAt",
      "updatedAt",
    ],
    ...orders.map((order) => [
      order.id,
      order.orderNumber,
      order.title,
      order.description,
      order.customer.name,
      order.customer.email,
      order.status,
      order.dueDate,
      order.totalAmount.toString(),
      order._count.jobs,
      order._count.payments,
      order.createdAt,
      order.updatedAt,
    ]),
  ]);
}

async function exportJobs() {
  const jobs = await prisma.job.findMany({
    include: {
      machine: true,
      order: {
        include: {
          customer: true,
        },
      },
      _count: {
        select: { files: true, materials: true },
      },
    },
    orderBy: { createdAt: "desc" },
  });

  return buildCsv([
    [
      "id",
      "name",
      "orderNumber",
      "customerName",
      "machineName",
      "garmentType",
      "designName",
      "quantity",
      "stitchCount",
      "threadColors",
      "status",
      "files",
      "materialRequirements",
      "startedAt",
      "completedAt",
      "createdAt",
      "updatedAt",
      "notes",
    ],
    ...jobs.map((job) => [
      job.id,
      job.name,
      job.order.orderNumber,
      job.order.customer.name,
      job.machine?.name,
      job.garmentType,
      job.designName,
      job.quantity,
      job.stitchCount,
      job.threadColors,
      job.status,
      job._count.files,
      job._count.materials,
      job.startedAt,
      job.completedAt,
      job.createdAt,
      job.updatedAt,
      job.notes,
    ]),
  ]);
}

async function exportInventory() {
  const items = await prisma.inventoryItem.findMany({
    include: {
      _count: {
        select: { jobMaterials: true, movements: true },
      },
    },
    orderBy: [{ category: "asc" }, { name: "asc" }],
  });

  return buildCsv([
    [
      "id",
      "sku",
      "name",
      "category",
      "color",
      "unit",
      "quantity",
      "reorderLevel",
      "unitCost",
      "supplier",
      "notes",
      "jobMaterialRequirements",
      "inventoryMovements",
      "createdAt",
      "updatedAt",
    ],
    ...items.map((item): CsvValue[] => [
      item.id,
      item.sku,
      item.name,
      item.category,
      item.color,
      item.unit,
      item.quantity,
      item.reorderLevel,
      item.unitCost.toString(),
      item.supplier,
      item.notes,
      item._count.jobMaterials,
      item._count.movements,
      item.createdAt,
      item.updatedAt,
    ]),
  ]);
}
