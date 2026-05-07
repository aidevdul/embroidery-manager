import Link from "next/link";
import { PageHeader } from "@/app/components/PageHeader";
import { StatusBadge } from "@/app/components/StatusBadge";
import { formatDate } from "@/app/lib/format";
import { prisma } from "@/app/lib/prisma";

export const dynamic = "force-dynamic";

const activeJobStatuses = ["QUEUED", "RUNNING", "QC"] as const;

export default async function Home() {
  const [
    customerCount,
    orderCount,
    jobCount,
    machineCount,
    pendingPayments,
    recentJobs,
    machines,
    inventoryItems,
  ] = await Promise.all([
    prisma.customer.count(),
    prisma.order.count(),
    prisma.job.count(),
    prisma.machine.count(),
    prisma.payment.count({ where: { status: "PENDING" } }),
    prisma.job.findMany({
      include: {
        machine: true,
        order: {
          include: {
            customer: true,
          },
        },
      },
      orderBy: { updatedAt: "desc" },
      take: 6,
      where: {
        status: {
          in: [...activeJobStatuses],
        },
      },
    }),
    prisma.machine.findMany({
      include: {
        _count: {
          select: { jobs: true },
        },
      },
      orderBy: { number: "asc" },
    }),
    prisma.inventoryItem.findMany({
      orderBy: { quantity: "asc" },
      take: 20,
    }),
  ]);

  const lowInventory = inventoryItems
    .filter((item) => item.quantity <= item.reorderLevel)
    .slice(0, 5);

  const metrics = [
    { href: "/customers", label: "Customers", value: customerCount },
    { href: "/orders", label: "Orders", value: orderCount },
    { href: "/jobs", label: "Jobs", value: jobCount },
    { href: "/machines", label: "Machines", value: machineCount },
  ];

  return (
    <div className="space-y-8">
      <PageHeader
        title="Production Dashboard"
        description="Track orders, embroidery jobs, machine assignments, inventory, and payments from one shop floor view."
        actionHref="/orders/new"
        actionLabel="New order"
      />

      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {metrics.map((metric) => (
          <Link
            key={metric.href}
            href={metric.href}
            className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm transition hover:border-emerald-200 hover:shadow"
          >
            <p className="text-sm font-medium text-slate-500">
              {metric.label}
            </p>
            <p className="mt-3 text-3xl font-semibold text-slate-950">
              {metric.value}
            </p>
          </Link>
        ))}
      </section>

      <section className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
        <div className="rounded-lg border border-slate-200 bg-white shadow-sm">
          <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
            <h2 className="font-semibold text-slate-950">Active jobs</h2>
            <Link
              href="/jobs"
              className="text-sm font-medium text-emerald-700 hover:text-emerald-900"
            >
              View all
            </Link>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-5 py-3">Job</th>
                  <th className="px-5 py-3">Order</th>
                  <th className="px-5 py-3">Machine</th>
                  <th className="px-5 py-3">Status</th>
                  <th className="px-5 py-3">Due</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {recentJobs.map((job) => (
                  <tr key={job.id}>
                    <td className="px-5 py-4 font-medium text-slate-950">
                      {job.name}
                    </td>
                    <td className="px-5 py-4 text-slate-600">
                      {job.order.orderNumber} - {job.order.customer.name}
                    </td>
                    <td className="px-5 py-4 text-slate-600">
                      {job.machine?.name ?? "Unassigned"}
                    </td>
                    <td className="px-5 py-4">
                      <StatusBadge value={job.status} />
                    </td>
                    <td className="px-5 py-4 text-slate-600">
                      {formatDate(job.order.dueDate)}
                    </td>
                  </tr>
                ))}
                {recentJobs.length === 0 ? (
                  <tr>
                    <td className="px-5 py-8 text-slate-500" colSpan={5}>
                      No queued or running jobs yet.
                    </td>
                  </tr>
                ) : null}
              </tbody>
            </table>
          </div>
        </div>

        <div className="space-y-6">
          <div className="rounded-lg border border-slate-200 bg-white shadow-sm">
            <div className="border-b border-slate-200 px-5 py-4">
              <h2 className="font-semibold text-slate-950">Machine load</h2>
            </div>
            <div className="divide-y divide-slate-100">
              {machines.map((machine) => (
                <div
                  key={machine.id}
                  className="flex items-center justify-between px-5 py-4"
                >
                  <div>
                    <p className="font-medium text-slate-950">
                      {machine.name}
                    </p>
                    <p className="text-sm text-slate-500">
                      {machine._count.jobs} total jobs
                    </p>
                  </div>
                  <StatusBadge value={machine.status} />
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-lg border border-slate-200 bg-white shadow-sm">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
              <h2 className="font-semibold text-slate-950">Attention</h2>
              <span className="text-sm text-slate-500">
                {pendingPayments} pending payments
              </span>
            </div>
            <div className="divide-y divide-slate-100">
              {lowInventory.map((item) => (
                <div
                  key={item.id}
                  className="flex items-center justify-between px-5 py-4"
                >
                  <div>
                    <p className="font-medium text-slate-950">{item.name}</p>
                    <p className="text-sm text-slate-500">
                      {item.quantity} {item.unit} on hand
                    </p>
                  </div>
                  <span className="text-sm font-medium text-amber-700">
                    Reorder at {item.reorderLevel}
                  </span>
                </div>
              ))}
              {lowInventory.length === 0 ? (
                <div className="px-5 py-8 text-sm text-slate-500">
                  No low-stock inventory items.
                </div>
              ) : null}
            </div>
          </div>
        </div>
      </section>

      <section className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
        <h2 className="font-semibold text-slate-950">Quick actions</h2>
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {[
            { href: "/customers/new", label: "Add customer" },
            { href: "/jobs/new", label: "Schedule job" },
            { href: "/inventory/new", label: "Add inventory" },
            { href: "/payments/new", label: "Record payment" },
          ].map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="rounded-md border border-slate-200 px-4 py-3 text-sm font-medium text-slate-700 transition hover:border-emerald-200 hover:bg-emerald-50 hover:text-emerald-900"
            >
              {item.label}
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
