import Link from "next/link";
import {
  assignMaterialToJob,
  deleteInventoryItem,
  recordInventoryMovement,
  removeMaterialRequirement,
} from "@/app/actions";
import { DeleteButton } from "@/app/components/DeleteButton";
import { PageHeader } from "@/app/components/PageHeader";
import { formatCurrency, formatDate } from "@/app/lib/format";
import { labelFromValue } from "@/app/lib/options";
import { prisma } from "@/app/lib/prisma";

export const dynamic = "force-dynamic";

const productionCategories = [
  "Thread",
  "Backing",
  "Needles",
  "Bobbins",
  "Garments",
] as const;

const activeJobStatuses = [
  "NEW",
  "ARTWORK",
  "DIGITIZING",
  "APPROVAL",
  "MATERIAL_READY",
  "QUEUED",
  "RUNNING",
] as const;

async function getInventoryItems() {
  return prisma.inventoryItem.findMany({
    include: {
      jobMaterials: {
        include: {
          job: {
            include: {
              order: {
                include: {
                  customer: true,
                },
              },
            },
          },
        },
        orderBy: { updatedAt: "desc" },
      },
      movements: {
        orderBy: { createdAt: "desc" },
        take: 3,
      },
    },
    orderBy: [{ category: "asc" }, { name: "asc" }],
  });
}

type InventoryItemWithRelations = Awaited<
  ReturnType<typeof getInventoryItems>
>[number];

function formatDateTime(value: Date | null | undefined) {
  if (!value) {
    return "Not set";
  }

  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(value);
}

function isLowStock(item: { quantity: number; reorderLevel: number }) {
  return item.quantity <= item.reorderLevel;
}

export default async function InventoryPage() {
  const [items, activeJobs, recentMovements] = await Promise.all([
    getInventoryItems(),
    prisma.job.findMany({
      include: {
        order: {
          include: {
            customer: true,
          },
        },
      },
      orderBy: [{ order: { dueDate: "asc" } }, { updatedAt: "desc" }],
      where: {
        status: { in: [...activeJobStatuses] },
      },
    }),
    prisma.inventoryMovement.findMany({
      include: {
        item: true,
      },
      orderBy: { createdAt: "desc" },
      take: 12,
    }),
  ]);

  const lowStockItems = items.filter(isLowStock);
  const categoryStats = productionCategories.map((category) => {
    const categoryItems = items.filter(
      (item) => item.category.toLowerCase() === category.toLowerCase(),
    );

    return {
      category,
      count: categoryItems.length,
      lowCount: categoryItems.filter(isLowStock).length,
    };
  });

  const activeJobOptions = activeJobs.map((job) => ({
    value: job.id,
    label: `${job.order.orderNumber} - ${job.order.customer.name} - ${job.name}`,
  }));

  return (
    <div className="space-y-6">
      <PageHeader
        title="Production Inventory"
        description="Track embroidery thread, backing, needles, bobbins, garments, stock movement, and job material requirements."
        actionHref="/inventory/new"
        actionLabel="New item"
      />

      {lowStockItems.length > 0 ? (
        <section className="rounded-lg border border-amber-300 bg-amber-50 p-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="font-semibold text-amber-950">
                Low-stock warning
              </h2>
              <p className="mt-1 text-sm text-amber-800">
                {lowStockItems.length} material{" "}
                {lowStockItems.length === 1 ? "is" : "items are"} at or below
                minimum stock.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              {lowStockItems.slice(0, 5).map((item) => (
                <span
                  key={item.id}
                  className="rounded-full bg-white px-3 py-1 text-xs font-semibold text-amber-900 shadow-sm"
                >
                  {item.name}: {item.quantity}/{item.reorderLevel} {item.unit}
                </span>
              ))}
            </div>
          </div>
        </section>
      ) : null}

      <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        {categoryStats.map((stat) => (
          <div
            key={stat.category}
            className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm"
          >
            <p className="text-sm font-medium text-slate-500">
              {stat.category}
            </p>
            <div className="mt-3 flex items-end justify-between gap-3">
              <p className="text-3xl font-semibold text-slate-950">
                {stat.count}
              </p>
              <span
                className={
                  stat.lowCount > 0
                    ? "rounded-full bg-amber-100 px-2.5 py-1 text-xs font-semibold text-amber-800"
                    : "rounded-full bg-emerald-100 px-2.5 py-1 text-xs font-semibold text-emerald-800"
                }
              >
                {stat.lowCount} low
              </span>
            </div>
          </div>
        ))}
      </section>

      <section className="grid gap-5 xl:grid-cols-2">
        {items.map((item) => (
          <InventoryCard
            activeJobOptions={activeJobOptions}
            item={item}
            key={item.id}
          />
        ))}
        {items.length === 0 ? (
          <div className="rounded-lg border border-slate-200 bg-white px-5 py-8 text-sm text-slate-500 shadow-sm">
            No inventory items yet.
          </div>
        ) : null}
      </section>

      <section className="rounded-lg border border-slate-200 bg-white shadow-sm">
        <div className="border-b border-slate-200 px-5 py-4">
          <h2 className="font-semibold text-slate-950">
            Inventory movement history
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            Latest stock in and stock out activity across production materials.
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500">
              <tr>
                <th className="px-5 py-3">Time</th>
                <th className="px-5 py-3">Material</th>
                <th className="px-5 py-3">Movement</th>
                <th className="px-5 py-3">Qty</th>
                <th className="px-5 py-3">Stock</th>
                <th className="px-5 py-3">Note</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {recentMovements.map((movement) => (
                <tr key={movement.id}>
                  <td className="px-5 py-4 text-slate-600">
                    {formatDateTime(movement.createdAt)}
                  </td>
                  <td className="px-5 py-4 font-medium text-slate-950">
                    {movement.item.name}
                  </td>
                  <td className="px-5 py-4">
                    <MovementBadge type={movement.type} />
                  </td>
                  <td className="px-5 py-4 text-slate-600">
                    {movement.quantity} {movement.item.unit}
                  </td>
                  <td className="px-5 py-4 text-slate-600">
                    {movement.previousQuantity} to {movement.newQuantity}
                  </td>
                  <td className="px-5 py-4 text-slate-600">
                    {movement.note ?? "No note"}
                  </td>
                </tr>
              ))}
              {recentMovements.length === 0 ? (
                <tr>
                  <td className="px-5 py-8 text-slate-500" colSpan={6}>
                    No inventory movements yet.
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

function InventoryCard({
  activeJobOptions,
  item,
}: {
  activeJobOptions: Array<{ value: string; label: string }>;
  item: InventoryItemWithRelations;
}) {
  const lowStock = isLowStock(item);
  const stockPercent =
    item.reorderLevel > 0
      ? Math.min(100, Math.round((item.quantity / item.reorderLevel) * 100))
      : 100;

  return (
    <article
      className={`rounded-lg border bg-white shadow-sm ${
        lowStock ? "border-amber-300 ring-2 ring-amber-100" : "border-slate-200"
      }`}
    >
      <div className="flex flex-col gap-4 border-b border-slate-200 p-5 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-lg font-semibold text-slate-950">
              {item.name}
            </h2>
            {lowStock ? (
              <span className="rounded-full bg-amber-100 px-2.5 py-1 text-xs font-semibold text-amber-800">
                Low stock
              </span>
            ) : null}
          </div>
          <p className="mt-1 text-sm text-slate-500">
            {item.category}
            {item.color ? ` - ${item.color}` : ""} - {item.sku ?? "No SKU"}
          </p>
          <p className="mt-1 text-sm text-slate-500">
            Supplier: {item.supplier ?? "Not set"}
          </p>
        </div>
        <div className="flex gap-2">
          <Link
            href={`/inventory/${item.id}/edit`}
            className="rounded-md border border-slate-300 px-3 py-1.5 text-sm font-medium text-slate-700 transition hover:bg-slate-100"
          >
            Edit
          </Link>
          <DeleteButton
            action={deleteInventoryItem.bind(null, item.id)}
            label="Delete"
          />
        </div>
      </div>

      <div className="grid gap-5 p-5 lg:grid-cols-[0.9fr_1.1fr]">
        <div className="space-y-5">
          <div>
            <div className="grid grid-cols-2 gap-3">
              <StockStat
                label="Current stock"
                tone={lowStock ? "warn" : "normal"}
                value={`${item.quantity} ${item.unit}`}
              />
              <StockStat
                label="Minimum stock"
                value={`${item.reorderLevel} ${item.unit}`}
              />
            </div>
            <div className="mt-4 h-3 overflow-hidden rounded-full bg-slate-100">
              <div
                className={`h-full rounded-full ${
                  lowStock ? "bg-amber-400" : "bg-emerald-500"
                }`}
                style={{ width: `${stockPercent}%` }}
              />
            </div>
            <div className="mt-2 flex justify-between text-xs text-slate-500">
              <span>Minimum coverage</span>
              <span>{stockPercent}%</span>
            </div>
            <p className="mt-3 text-sm text-slate-500">
              Unit cost: {formatCurrency(item.unitCost)}
            </p>
          </div>

          <form className="rounded-lg border border-slate-200 bg-slate-50 p-3">
            <p className="text-sm font-semibold text-slate-950">
              Stock movement
            </p>
            <div className="mt-3 grid gap-2 sm:grid-cols-[7rem_1fr]">
              <input
                className="rounded-md border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-100"
                defaultValue={1}
                min={1}
                name="quantity"
                type="number"
              />
              <input
                className="rounded-md border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-100"
                name="note"
                placeholder="Optional note"
                type="text"
              />
            </div>
            <div className="mt-3 grid grid-cols-2 gap-2">
              <button
                className="rounded-md bg-emerald-700 px-3 py-2 text-sm font-semibold text-white transition hover:bg-emerald-800"
                formAction={recordInventoryMovement.bind(
                  null,
                  item.id,
                  "STOCK_IN",
                )}
                type="submit"
              >
                Stock In
              </button>
              <button
                className="rounded-md border border-red-200 px-3 py-2 text-sm font-semibold text-red-700 transition hover:bg-red-50"
                formAction={recordInventoryMovement.bind(
                  null,
                  item.id,
                  "STOCK_OUT",
                )}
                type="submit"
              >
                Stock Out
              </button>
            </div>
          </form>
        </div>

        <div className="space-y-5">
          <section>
            <div className="flex items-center justify-between gap-3">
              <h3 className="font-semibold text-slate-950">
                Jobs requiring this material
              </h3>
              <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-600">
                {item.jobMaterials.length}
              </span>
            </div>
            <div className="mt-3 divide-y divide-slate-100 rounded-lg border border-slate-200">
              {item.jobMaterials.map((requirement) => (
                <div
                  key={requirement.id}
                  className="flex items-start justify-between gap-3 p-3"
                >
                  <div>
                    <p className="font-medium text-slate-950">
                      {requirement.job.name}
                    </p>
                    <p className="mt-1 text-sm text-slate-500">
                      {requirement.job.order.orderNumber} -{" "}
                      {requirement.job.order.customer.name}
                    </p>
                    <p className="mt-1 text-sm text-slate-500">
                      Due {formatDate(requirement.job.order.dueDate)}
                    </p>
                    {requirement.note ? (
                      <p className="mt-1 text-sm text-slate-500">
                        {requirement.note}
                      </p>
                    ) : null}
                  </div>
                  <div className="text-right">
                    <p className="font-semibold text-slate-950">
                      {requirement.quantity} {item.unit}
                    </p>
                    <form action={removeMaterialRequirement.bind(null, requirement.id)}>
                      <button
                        className="mt-2 text-xs font-semibold text-red-700 hover:text-red-900"
                        type="submit"
                      >
                        Remove
                      </button>
                    </form>
                  </div>
                </div>
              ))}
              {item.jobMaterials.length === 0 ? (
                <div className="p-4 text-sm text-slate-500">
                  No jobs require this material yet.
                </div>
              ) : null}
            </div>
          </section>

          <form
            action={assignMaterialToJob.bind(null, item.id)}
            className="rounded-lg border border-slate-200 bg-slate-50 p-3"
          >
            <p className="text-sm font-semibold text-slate-950">
              Assign material to job
            </p>
            <div className="mt-3 grid gap-2">
              <select
                className="rounded-md border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-100"
                disabled={activeJobOptions.length === 0}
                name="jobId"
                required
              >
                <option value="">Select active job</option>
                {activeJobOptions.map((job) => (
                  <option key={job.value} value={job.value}>
                    {job.label}
                  </option>
                ))}
              </select>
              <div className="grid gap-2 sm:grid-cols-[7rem_1fr]">
                <input
                  className="rounded-md border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-100"
                  defaultValue={1}
                  min={1}
                  name="quantity"
                  type="number"
                />
                <input
                  className="rounded-md border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-100"
                  name="note"
                  placeholder="Thread color, size, or placement"
                  type="text"
                />
              </div>
              <button
                className="rounded-md bg-slate-900 px-3 py-2 text-sm font-semibold text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:bg-slate-300"
                disabled={activeJobOptions.length === 0}
                type="submit"
              >
                Add Requirement
              </button>
            </div>
          </form>

          <section>
            <h3 className="font-semibold text-slate-950">Recent movement</h3>
            <div className="mt-3 divide-y divide-slate-100 rounded-lg border border-slate-200">
              {item.movements.map((movement) => (
                <div
                  key={movement.id}
                  className="flex items-center justify-between gap-3 p-3 text-sm"
                >
                  <div>
                    <MovementBadge type={movement.type} />
                    <p className="mt-1 text-slate-500">
                      {formatDateTime(movement.createdAt)}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="font-medium text-slate-950">
                      {movement.quantity} {item.unit}
                    </p>
                    <p className="text-slate-500">
                      {movement.previousQuantity} to {movement.newQuantity}
                    </p>
                  </div>
                </div>
              ))}
              {item.movements.length === 0 ? (
                <div className="p-4 text-sm text-slate-500">
                  No recent stock movement.
                </div>
              ) : null}
            </div>
          </section>
        </div>
      </div>
    </article>
  );
}

function StockStat({
  label,
  tone = "normal",
  value,
}: {
  label: string;
  tone?: "normal" | "warn";
  value: string;
}) {
  return (
    <div className="rounded-lg border border-slate-200 p-3">
      <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
        {label}
      </p>
      <p
        className={`mt-2 text-xl font-semibold ${
          tone === "warn" ? "text-amber-700" : "text-slate-950"
        }`}
      >
        {value}
      </p>
    </div>
  );
}

function MovementBadge({ type }: { type: string }) {
  const isIn = type === "STOCK_IN";

  return (
    <span
      className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${
        isIn
          ? "bg-emerald-100 text-emerald-800"
          : "bg-red-100 text-red-700"
      }`}
    >
      {labelFromValue(type)}
    </span>
  );
}
