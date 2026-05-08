import Link from "next/link";
import { PageHeader } from "@/app/components/PageHeader";
import { StatusBadge } from "@/app/components/StatusBadge";
import { requireUser } from "@/app/lib/auth";
import { formatCurrency, formatDate } from "@/app/lib/format";
import { MACHINE_STATUS_OPTIONS } from "@/app/lib/options";
import { can, canAccessPath } from "@/app/lib/permissions";
import { prisma } from "@/app/lib/prisma";

export const dynamic = "force-dynamic";

const incompleteJobStatuses = [
  "NEW",
  "ARTWORK",
  "DIGITIZING",
  "APPROVAL",
  "MATERIAL_READY",
  "QUEUED",
  "RUNNING",
  "QC",
  "PACKED",
] as const;

function getTodayRange() {
  const start = new Date();
  start.setHours(0, 0, 0, 0);

  const end = new Date(start);
  end.setDate(end.getDate() + 1);

  return { start, end };
}

export default async function Home() {
  const user = await requireUser();
  const { start: todayStart, end: tomorrowStart } = getTodayRange();
  const canManageInventory = can(user.role, "manageInventory");
  const canManageOrders = can(user.role, "manageOrders");
  const canViewJobs = canAccessPath(user.role, "/jobs");
  const canViewMachines = canAccessPath(user.role, "/machines");

  const [
    customerCount,
    orderCount,
    jobCount,
    machineCount,
    pendingPayments,
  ] = await Promise.all([
    prisma.customer.count(),
    prisma.order.count(),
    prisma.job.count(),
    prisma.machine.count(),
    prisma.payment.count({ where: { status: "PENDING" } }),
  ]);

  const machines = await prisma.machine.findMany({
    include: {
      _count: {
        select: { jobs: true },
      },
    },
    orderBy: { number: "asc" },
  });

  const [lateJobs, jobsDueToday] = await Promise.all([
    prisma.job.findMany({
      include: {
        machine: true,
        order: {
          include: {
            customer: true,
          },
        },
      },
      orderBy: [{ order: { dueDate: "asc" } }, { updatedAt: "desc" }],
      take: 8,
      where: {
        status: { in: [...incompleteJobStatuses] },
        order: {
          dueDate: {
            lt: todayStart,
          },
        },
      },
    }),
    prisma.job.findMany({
      include: {
        machine: true,
        order: {
          include: {
            customer: true,
          },
        },
      },
      orderBy: [{ order: { dueDate: "asc" } }, { updatedAt: "desc" }],
      take: 8,
      where: {
        status: { in: [...incompleteJobStatuses] },
        order: {
          dueDate: {
            gte: todayStart,
            lt: tomorrowStart,
          },
        },
      },
    }),
  ]);

  const inventoryItems = await prisma.inventoryItem.findMany({
    orderBy: [{ quantity: "asc" }, { name: "asc" }],
    take: 30,
  });

  const recentOrders = await prisma.order.findMany({
    include: {
      customer: true,
      _count: {
        select: { jobs: true, payments: true },
      },
    },
    orderBy: { createdAt: "desc" },
    take: 8,
  });

  const lowInventory = inventoryItems
    .filter((item) => item.quantity <= item.reorderLevel)
    .slice(0, 8);

  const machineStatusCounts = MACHINE_STATUS_OPTIONS.map((status) => ({
    status,
    count: machines.filter((machine) => machine.status === status).length,
  }));

  const metrics = [
    { href: "/customers", label: "Customers", value: customerCount },
    { href: "/orders", label: "Orders", value: orderCount },
    { href: "/jobs", label: "Jobs", value: jobCount },
    { href: "/machines", label: "Machines", value: machineCount },
  ];
  const quickActions = [
    can(user.role, "manageCustomers")
      ? { href: "/customers/new", label: "Add customer" }
      : null,
    canManageOrders ? { href: "/orders/new", label: "New order" } : null,
    can(user.role, "manageJobs")
      ? { href: "/jobs/new", label: "Schedule job" }
      : null,
    canManageInventory
      ? { href: "/inventory/new", label: "Add inventory" }
      : null,
    can(user.role, "managePayments")
      ? { href: "/payments/new", label: "Record payment" }
      : null,
  ].filter((item): item is { href: string; label: string } => Boolean(item));

  return (
    <div className="space-y-8">
      <PageHeader
        title="Production Dashboard"
        description="Track machine readiness, urgent jobs, inventory gaps, and new orders from one shop floor view."
        actionHref={canManageOrders ? "/orders/new" : undefined}
        actionLabel={canManageOrders ? "New order" : undefined}
      />

      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {metrics.map((metric) => (
          <MetricCard
            href={
              canAccessPath(user.role, metric.href) ? metric.href : undefined
            }
            key={metric.href}
            label={metric.label}
            value={metric.value}
          />
        ))}
      </section>

      {lowInventory.length > 0 ? (
        <LowInventoryAlert
          href={canManageInventory ? "/inventory" : undefined}
          items={lowInventory}
        />
      ) : null}

      <section className="grid gap-6 lg:grid-cols-[1.1fr_1fr]">
        <div className="rounded-lg border border-slate-200 bg-white shadow-sm">
          <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
            <div>
              <h2 className="font-semibold text-slate-950">
                Machine status summary
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                {machines.length} machines tracked
              </p>
            </div>
            {canViewMachines ? (
              <Link
                href="/machines"
                className="text-sm font-medium text-emerald-700 hover:text-emerald-900"
              >
                Manage
              </Link>
            ) : null}
          </div>
          <div className="grid gap-3 p-5 sm:grid-cols-2">
            {machineStatusCounts.map((item) => (
              <div
                key={item.status}
                className="rounded-md border border-slate-200 p-4"
              >
                <div className="flex items-center justify-between gap-3">
                  <StatusBadge value={item.status} />
                  <span className="text-2xl font-semibold text-slate-950">
                    {item.count}
                  </span>
                </div>
              </div>
            ))}
          </div>
          <div className="divide-y divide-slate-100 border-t border-slate-200">
            {machines.map((machine) => (
              <div
                key={machine.id}
                className="flex items-center justify-between gap-4 px-5 py-4"
              >
                <div>
                  <p className="font-medium text-slate-950">{machine.name}</p>
                  <p className="text-sm text-slate-500">
                    {machine._count.jobs} total jobs
                  </p>
                </div>
                <StatusBadge value={machine.status} />
              </div>
            ))}
          </div>
        </div>

        <div className="grid gap-6">
          <JobListCard
            emptyText="No late jobs."
            href={canViewJobs ? "/jobs" : undefined}
            jobs={lateJobs}
            title="Late jobs"
            tone="danger"
          />
          <JobListCard
            emptyText="No jobs due today."
            href={canViewJobs ? "/jobs" : undefined}
            jobs={jobsDueToday}
            title="Jobs due today"
            tone="today"
          />
        </div>
      </section>

      <section className="grid gap-6 lg:grid-cols-[1fr_1.2fr]">
        <div className="rounded-lg border border-slate-200 bg-white shadow-sm">
          <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
            <div>
              <h2 className="font-semibold text-slate-950">
                Low stock inventory
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                Items at or below reorder level
              </p>
            </div>
            {canManageInventory ? (
              <Link
                href="/inventory"
                className="text-sm font-medium text-emerald-700 hover:text-emerald-900"
              >
                View all
              </Link>
            ) : null}
          </div>
          <div className="divide-y divide-slate-100">
            {lowInventory.map((item) => (
              <div
                key={item.id}
                className="flex items-center justify-between gap-4 px-5 py-4"
              >
                <div>
                  <p className="font-medium text-slate-950">{item.name}</p>
                  <p className="text-sm text-slate-500">
                    {item.category}
                    {item.color ? ` - ${item.color}` : ""}
                  </p>
                </div>
                <div className="text-right">
                  <p className="font-semibold text-amber-700">
                    {item.quantity} {item.unit}
                  </p>
                  <p className="text-xs text-slate-500">
                    Reorder at {item.reorderLevel}
                  </p>
                </div>
              </div>
            ))}
            {lowInventory.length === 0 ? (
              <div className="px-5 py-8 text-sm text-slate-500">
                No low-stock inventory items.
              </div>
            ) : null}
          </div>
        </div>

        <div className="rounded-lg border border-slate-200 bg-white shadow-sm">
          <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
            <div>
              <h2 className="font-semibold text-slate-950">Recent orders</h2>
              <p className="mt-1 text-sm text-slate-500">
                Latest customer orders entering production
              </p>
            </div>
            {canManageOrders ? (
              <Link
                href="/orders"
                className="text-sm font-medium text-emerald-700 hover:text-emerald-900"
              >
                View all
              </Link>
            ) : null}
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-5 py-3">Order</th>
                  <th className="px-5 py-3">Customer</th>
                  <th className="px-5 py-3">Due</th>
                  <th className="px-5 py-3">Status</th>
                  <th className="px-5 py-3">Total</th>
                  <th className="px-5 py-3">Jobs</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {recentOrders.map((order) => (
                  <tr key={order.id}>
                    <td className="px-5 py-4">
                      <div className="font-medium text-slate-950">
                        {order.orderNumber}
                      </div>
                      <div className="text-slate-600">{order.title}</div>
                    </td>
                    <td className="px-5 py-4 text-slate-600">
                      {order.customer.name}
                    </td>
                    <td className="px-5 py-4 text-slate-600">
                      {formatDate(order.dueDate)}
                    </td>
                    <td className="px-5 py-4">
                      <StatusBadge value={order.status} />
                    </td>
                    <td className="px-5 py-4 text-slate-600">
                      {formatCurrency(order.totalAmount)}
                    </td>
                    <td className="px-5 py-4 text-slate-600">
                      {order._count.jobs}
                    </td>
                  </tr>
                ))}
                {recentOrders.length === 0 ? (
                  <tr>
                    <td className="px-5 py-8 text-slate-500" colSpan={6}>
                      No recent orders.
                    </td>
                  </tr>
                ) : null}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {quickActions.length > 0 ? (
        <section className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <h2 className="font-semibold text-slate-950">Quick actions</h2>
            {can(user.role, "managePayments") ? (
              <span className="text-sm text-slate-500">
                {pendingPayments} pending payments
              </span>
            ) : null}
          </div>
          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {quickActions.map((item) => (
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
      ) : null}
    </div>
  );
}

type DashboardJob = {
  id: string;
  name: string;
  status: string;
  machine: { name: string } | null;
  order: {
    orderNumber: string;
    dueDate: Date | null;
    customer: { name: string };
  };
};

function MetricCard({
  href,
  label,
  value,
}: {
  href?: string;
  label: string;
  value: number;
}) {
  const content = (
    <>
      <p className="text-sm font-medium text-slate-500">{label}</p>
      <p className="mt-3 text-3xl font-semibold text-slate-950">{value}</p>
    </>
  );
  const className =
    "rounded-lg border border-slate-200 bg-white p-5 shadow-sm transition hover:border-emerald-200 hover:shadow";

  return href ? (
    <Link className={className} href={href}>
      {content}
    </Link>
  ) : (
    <div className={className}>{content}</div>
  );
}

function LowInventoryAlert({
  href,
  items,
}: {
  href?: string;
  items: {
    id: string;
    name: string;
    quantity: number;
    reorderLevel: number;
    unit: string;
  }[];
}) {
  const content = (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <p className="text-sm font-semibold uppercase tracking-wide text-amber-700">
          Low-stock warning
        </p>
        <h2 className="mt-1 text-lg font-semibold text-amber-950">
          {items.length} production material{" "}
          {items.length === 1 ? "needs" : "items need"} attention
        </h2>
      </div>
      <div className="flex flex-wrap gap-2">
        {items.slice(0, 4).map((item) => (
          <span
            key={item.id}
            className="rounded-full bg-white px-3 py-1 text-xs font-semibold text-amber-900 shadow-sm"
          >
            {item.name}: {item.quantity}/{item.reorderLevel} {item.unit}
          </span>
        ))}
      </div>
    </div>
  );
  const className =
    "block rounded-lg border border-amber-300 bg-amber-50 p-5 shadow-sm transition hover:bg-amber-100";

  return href ? (
    <Link className={className} href={href}>
      {content}
    </Link>
  ) : (
    <div className={className}>{content}</div>
  );
}

function JobListCard({
  emptyText,
  href,
  jobs,
  title,
  tone,
}: {
  emptyText: string;
  href?: string;
  jobs: DashboardJob[];
  title: string;
  tone: "danger" | "today";
}) {
  const toneClasses =
    tone === "danger"
      ? "border-red-200 bg-red-50 text-red-700"
      : "border-amber-200 bg-amber-50 text-amber-700";

  return (
    <div className="rounded-lg border border-slate-200 bg-white shadow-sm">
      <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
        <div>
          <h2 className="font-semibold text-slate-950">{title}</h2>
          <p className="mt-1 text-sm text-slate-500">
            {jobs.length} {jobs.length === 1 ? "job" : "jobs"}
          </p>
        </div>
        {href ? (
          <Link
            href={href}
            className="text-sm font-medium text-emerald-700 hover:text-emerald-900"
          >
            View all
          </Link>
        ) : null}
      </div>
      <div className="divide-y divide-slate-100">
        {jobs.map((job) => (
          <div key={job.id} className="px-5 py-4">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
              <div>
                <p className="font-medium text-slate-950">{job.name}</p>
                <p className="mt-1 text-sm text-slate-500">
                  {job.order.orderNumber} - {job.order.customer.name}
                </p>
                <p className="mt-1 text-sm text-slate-500">
                  {job.machine?.name ?? "Unassigned"}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2 sm:justify-end">
                <span
                  className={`rounded-full border px-2.5 py-1 text-xs font-semibold ${toneClasses}`}
                >
                  Due {formatDate(job.order.dueDate)}
                </span>
                <StatusBadge value={job.status} />
              </div>
            </div>
          </div>
        ))}
        {jobs.length === 0 ? (
          <div className="px-5 py-8 text-sm text-slate-500">{emptyText}</div>
        ) : null}
      </div>
    </div>
  );
}
