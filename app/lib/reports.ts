import { prisma } from "@/app/lib/prisma";

export const REPORT_PERIODS = ["daily", "weekly", "monthly"] as const;

export type ReportPeriod = (typeof REPORT_PERIODS)[number];

const completedProductionStatuses = ["QC", "PACKED", "DELIVERED"] as const;
const pendingProductionStatuses = [
  "NEW",
  "ARTWORK",
  "DIGITIZING",
  "APPROVAL",
  "MATERIAL_READY",
  "QUEUED",
  "RUNNING",
] as const;

export type ReportRow = {
  completedJobs: number;
  label: string;
  quantityProduced: number;
  revenueCollected: number;
  runtimeHours: number;
  stitchCount: number;
  utilization: number;
};

export type ProductionReport = {
  completedJobs: number;
  customerRows: ReportRow[];
  end: Date;
  lateJobs: number;
  machineRows: ReportRow[];
  machineUtilization: number;
  pendingJobs: number;
  period: ReportPeriod;
  revenueCollected: number;
  start: Date;
  totalOrders: number;
  totalQuantityProduced: number;
  totalStitchCount: number;
};

type CompletedJob = Awaited<ReturnType<typeof getCompletedJobs>>[number];
type PaidPayment = Awaited<ReturnType<typeof getPaidPayments>>[number];
type ReportMachine = {
  id: string;
  name: string;
  number: number;
};

export function parseReportPeriod(value: string | string[] | undefined) {
  const candidate = Array.isArray(value) ? value[0] : value;

  return REPORT_PERIODS.includes(candidate as ReportPeriod)
    ? (candidate as ReportPeriod)
    : "daily";
}

export function getReportPeriodLabel(period: ReportPeriod) {
  const labels: Record<ReportPeriod, string> = {
    daily: "Today",
    weekly: "This week",
    monthly: "This month",
  };

  return labels[period];
}

export function getReportRange(period: ReportPeriod, now = new Date()) {
  const start = new Date(now);
  start.setHours(0, 0, 0, 0);

  if (period === "weekly") {
    start.setDate(start.getDate() - start.getDay());
  }

  if (period === "monthly") {
    start.setDate(1);
  }

  return { start, end: now };
}

export async function getProductionReport(period: ReportPeriod) {
  const { start, end } = getReportRange(period);

  const [
    machines,
    totalOrders,
    completedJobs,
    pendingJobs,
    lateJobs,
    paidPayments,
  ] = await Promise.all([
    prisma.machine.findMany({
      orderBy: { number: "asc" },
    }),
    prisma.order.count({
      where: {
        createdAt: {
          gte: start,
          lte: end,
        },
      },
    }),
    getCompletedJobs(start, end),
    prisma.job.count({
      where: {
        createdAt: { lte: end },
        status: { in: [...pendingProductionStatuses] },
      },
    }),
    prisma.job.count({
      where: {
        order: {
          dueDate: {
            lt: end,
          },
        },
        status: { in: [...pendingProductionStatuses] },
      },
    }),
    getPaidPayments(start, end),
  ]);

  const totalQuantityProduced = completedJobs.reduce(
    (total, job) => total + job.quantity,
    0,
  );
  const totalStitchCount = completedJobs.reduce(
    (total, job) => total + getJobStitches(job),
    0,
  );
  const revenueCollected = paidPayments.reduce(
    (total, payment) => total + Number(payment.amount),
    0,
  );
  const runtimeHours = completedJobs.reduce(
    (total, job) => total + getRuntimeHours(job, start, end),
    0,
  );
  const periodHours = Math.max(
    (end.getTime() - start.getTime()) / (1000 * 60 * 60),
    1,
  );
  const machineUtilization =
    machines.length > 0 ? runtimeHours / (periodHours * machines.length) : 0;

  return {
    completedJobs: completedJobs.length,
    customerRows: buildCustomerRows(completedJobs, paidPayments),
    end,
    lateJobs,
    machineRows: buildMachineRows(completedJobs, machines, start, end),
    machineUtilization,
    pendingJobs,
    period,
    revenueCollected,
    start,
    totalOrders,
    totalQuantityProduced,
    totalStitchCount,
  } satisfies ProductionReport;
}

async function getCompletedJobs(start: Date, end: Date) {
  return prisma.job.findMany({
    include: {
      machine: true,
      order: {
        include: {
          customer: true,
        },
      },
    },
    orderBy: [{ completedAt: "desc" }, { updatedAt: "desc" }],
    where: {
      OR: [
        {
          completedAt: {
            gte: start,
            lte: end,
          },
        },
        {
          completedAt: null,
          status: { in: [...completedProductionStatuses] },
          updatedAt: {
            gte: start,
            lte: end,
          },
        },
      ],
      status: { not: "CANCELLED" },
    },
  });
}

async function getPaidPayments(start: Date, end: Date) {
  return prisma.payment.findMany({
    include: {
      order: {
        include: {
          customer: true,
        },
      },
    },
    where: {
      OR: [
        {
          paidAt: {
            gte: start,
            lte: end,
          },
        },
        {
          createdAt: {
            gte: start,
            lte: end,
          },
          paidAt: null,
        },
      ],
      status: "PAID",
    },
  });
}

function buildMachineRows(
  completedJobs: CompletedJob[],
  machines: ReportMachine[],
  start: Date,
  end: Date,
) {
  const periodHours = Math.max(
    (end.getTime() - start.getTime()) / (1000 * 60 * 60),
    1,
  );
  const rowsByMachine = new Map<string, ReportRow>();

  for (const machine of machines) {
    rowsByMachine.set(machine.id, {
      completedJobs: 0,
      label: `${machine.number}. ${machine.name}`,
      quantityProduced: 0,
      revenueCollected: 0,
      runtimeHours: 0,
      stitchCount: 0,
      utilization: 0,
    });
  }

  const unassignedKey = "unassigned";

  for (const job of completedJobs) {
    const key = job.machineId ?? unassignedKey;
    const row =
      rowsByMachine.get(key) ??
      ({
        completedJobs: 0,
        label: job.machine?.name ?? "Unassigned",
        quantityProduced: 0,
        revenueCollected: 0,
        runtimeHours: 0,
        stitchCount: 0,
        utilization: 0,
      } satisfies ReportRow);

    row.completedJobs += 1;
    row.quantityProduced += job.quantity;
    row.runtimeHours += getRuntimeHours(job, start, end);
    row.stitchCount += getJobStitches(job);
    row.utilization = row.runtimeHours / periodHours;
    rowsByMachine.set(key, row);
  }

  return [...rowsByMachine.values()];
}

function buildCustomerRows(
  completedJobs: CompletedJob[],
  paidPayments: PaidPayment[],
) {
  const rowsByCustomer = new Map<string, ReportRow>();

  for (const job of completedJobs) {
    const customer = job.order.customer;
    const row =
      rowsByCustomer.get(customer.id) ??
      ({
        completedJobs: 0,
        label: customer.name,
        quantityProduced: 0,
        revenueCollected: 0,
        runtimeHours: 0,
        stitchCount: 0,
        utilization: 0,
      } satisfies ReportRow);

    row.completedJobs += 1;
    row.quantityProduced += job.quantity;
    row.stitchCount += getJobStitches(job);
    rowsByCustomer.set(customer.id, row);
  }

  for (const payment of paidPayments) {
    const customer = payment.order.customer;
    const row = rowsByCustomer.get(customer.id);

    if (row) {
      row.revenueCollected += Number(payment.amount);
      rowsByCustomer.set(customer.id, row);
    }
  }

  return [...rowsByCustomer.values()].sort((a, b) => {
    if (b.completedJobs !== a.completedJobs) {
      return b.completedJobs - a.completedJobs;
    }

    return a.label.localeCompare(b.label);
  });
}

function getJobCompletionDate(job: CompletedJob) {
  return job.completedAt ?? job.updatedAt;
}

function getRuntimeHours(job: CompletedJob, start: Date, end: Date) {
  const completedAt = getJobCompletionDate(job);

  if (!job.startedAt || !completedAt) {
    return 0;
  }

  const startedAt = Math.max(job.startedAt.getTime(), start.getTime());
  const finishedAt = Math.min(completedAt.getTime(), end.getTime());
  const runtimeMs = Math.max(finishedAt - startedAt, 0);

  return runtimeMs / (1000 * 60 * 60);
}

function getJobStitches(job: CompletedJob) {
  return (job.stitchCount ?? 0) * job.quantity;
}
