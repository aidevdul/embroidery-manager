import Link from "next/link";
import { redirect } from "next/navigation";
import { PageHeader } from "@/app/components/PageHeader";
import { requireUser } from "@/app/lib/auth";
import { formatCurrency } from "@/app/lib/format";
import { can } from "@/app/lib/permissions";
import {
  getProductionReport,
  getReportPeriodLabel,
  parseReportPeriod,
  REPORT_PERIODS,
  type ReportPeriod,
  type ReportRow,
} from "@/app/lib/reports";

export const dynamic = "force-dynamic";

type ReportsPageProps = {
  searchParams: Promise<{
    period?: string | string[];
  }>;
};

const metricCards = [
  "totalOrders",
  "completedJobs",
  "pendingJobs",
  "lateJobs",
  "totalStitchCount",
  "totalQuantityProduced",
  "machineUtilization",
  "revenueCollected",
] as const;

type MetricKey = (typeof metricCards)[number];
type MetricCard = {
  label: string;
  tone?: "danger" | "default";
  value: string;
};

export default async function ReportsPage({ searchParams }: ReportsPageProps) {
  const params = await searchParams;
  const period = parseReportPeriod(params.period);
  const user = await requireUser();

  if (!can(user.role, "viewReports")) {
    redirect("/");
  }

  const report = await getProductionReport(period);

  const metrics: Record<MetricKey, MetricCard> = {
    totalOrders: {
      label: "Total orders",
      value: formatNumber(report.totalOrders),
    },
    completedJobs: {
      label: "Completed jobs",
      value: formatNumber(report.completedJobs),
    },
    pendingJobs: {
      label: "Pending jobs",
      value: formatNumber(report.pendingJobs),
    },
    lateJobs: {
      label: "Late jobs",
      tone: report.lateJobs > 0 ? "danger" : "default",
      value: formatNumber(report.lateJobs),
    },
    totalStitchCount: {
      label: "Total stitch count",
      value: formatNumber(report.totalStitchCount),
    },
    totalQuantityProduced: {
      label: "Total quantity produced",
      value: formatNumber(report.totalQuantityProduced),
    },
    machineUtilization: {
      label: "Machine utilization",
      value: formatPercent(report.machineUtilization),
    },
    revenueCollected: {
      label: "Revenue collected",
      value: formatCurrency(report.revenueCollected),
    },
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Production Reports"
        description="Review production totals, machine output, customer output, utilization, and collected revenue."
      />

      <section className="flex flex-col gap-4 rounded-lg border border-slate-200 bg-white p-4 shadow-sm sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-sm font-medium text-slate-950">
            {getReportPeriodLabel(period)}
          </p>
          <p className="mt-1 text-sm text-slate-500">
            {formatDateTime(report.start)} to {formatDateTime(report.end)}
          </p>
        </div>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="inline-flex rounded-md border border-slate-200 bg-slate-50 p-1">
            {REPORT_PERIODS.map((option) => (
              <PeriodLink
                active={period === option}
                key={option}
                period={option}
              />
            ))}
          </div>
          <Link
            className="inline-flex items-center justify-center rounded-md bg-emerald-700 px-4 py-2 text-sm font-semibold text-white transition hover:bg-emerald-800"
            href={`/reports/export?period=${period}`}
          >
            Export CSV
          </Link>
        </div>
      </section>

      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {metricCards.map((key) => (
          <ReportCard
            key={key}
            label={metrics[key].label}
            tone={metrics[key].tone}
            value={metrics[key].value}
          />
        ))}
      </section>

      <section className="grid gap-6 xl:grid-cols-2">
        <ReportTable
          columns={[
            "Machine",
            "Jobs",
            "Quantity",
            "Stitches",
            "Run time",
            "Utilization",
          ]}
          emptyText="No machines have completed jobs in this period."
          renderRow={(row) => (
            <>
              <td className="px-5 py-4 font-medium text-slate-950">
                {row.label}
              </td>
              <td className="px-5 py-4 text-slate-600">
                {formatNumber(row.completedJobs)}
              </td>
              <td className="px-5 py-4 text-slate-600">
                {formatNumber(row.quantityProduced)}
              </td>
              <td className="px-5 py-4 text-slate-600">
                {formatNumber(row.stitchCount)}
              </td>
              <td className="px-5 py-4 text-slate-600">
                {formatHours(row.runtimeHours)}
              </td>
              <td className="px-5 py-4 text-slate-600">
                {formatPercent(row.utilization)}
              </td>
            </>
          )}
          rows={report.machineRows}
          title="Jobs Completed by Machine"
        />

        <ReportTable
          columns={["Customer", "Jobs", "Quantity", "Stitches", "Revenue"]}
          emptyText="No customers have completed jobs in this period."
          renderRow={(row) => (
            <>
              <td className="px-5 py-4 font-medium text-slate-950">
                {row.label}
              </td>
              <td className="px-5 py-4 text-slate-600">
                {formatNumber(row.completedJobs)}
              </td>
              <td className="px-5 py-4 text-slate-600">
                {formatNumber(row.quantityProduced)}
              </td>
              <td className="px-5 py-4 text-slate-600">
                {formatNumber(row.stitchCount)}
              </td>
              <td className="px-5 py-4 text-slate-600">
                {formatCurrency(row.revenueCollected)}
              </td>
            </>
          )}
          rows={report.customerRows}
          title="Jobs Completed by Customer"
        />
      </section>
    </div>
  );
}

function PeriodLink({
  active,
  period,
}: {
  active: boolean;
  period: ReportPeriod;
}) {
  return (
    <Link
      className={`rounded px-3 py-1.5 text-sm font-semibold transition ${
        active
          ? "bg-white text-emerald-800 shadow-sm"
          : "text-slate-600 hover:text-slate-950"
      }`}
      href={`/reports?period=${period}`}
    >
      {period.charAt(0).toUpperCase() + period.slice(1)}
    </Link>
  );
}

function ReportCard({
  label,
  tone = "default",
  value,
}: {
  label: string;
  tone?: "danger" | "default";
  value: string;
}) {
  const toneClasses =
    tone === "danger"
      ? "border-red-200 bg-red-50 text-red-700"
      : "border-slate-200 bg-white text-slate-950";

  return (
    <article className={`rounded-lg border p-5 shadow-sm ${toneClasses}`}>
      <p className="text-sm font-medium text-slate-500">{label}</p>
      <p className="mt-3 text-3xl font-semibold tracking-tight">{value}</p>
    </article>
  );
}

function ReportTable({
  columns,
  emptyText,
  renderRow,
  rows,
  title,
}: {
  columns: string[];
  emptyText: string;
  renderRow: (row: ReportRow) => React.ReactNode;
  rows: ReportRow[];
  title: string;
}) {
  return (
    <div className="overflow-hidden rounded-lg border border-slate-200 bg-white shadow-sm">
      <div className="border-b border-slate-200 px-5 py-4">
        <h2 className="font-semibold text-slate-950">{title}</h2>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[760px] text-left text-sm">
          <thead className="bg-slate-50 text-xs uppercase text-slate-500">
            <tr>
              {columns.map((column) => (
                <th className="px-5 py-3" key={column}>
                  {column}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {rows.map((row) => (
              <tr key={row.label}>{renderRow(row)}</tr>
            ))}
            {rows.length === 0 ? (
              <tr>
                <td className="px-5 py-8 text-slate-500" colSpan={columns.length}>
                  {emptyText}
                </td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function formatDateTime(value: Date) {
  return new Intl.DateTimeFormat("en-US", {
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    month: "short",
    year: "numeric",
  }).format(value);
}

function formatHours(value: number) {
  if (value === 0) {
    return "0h";
  }

  return `${value.toFixed(value < 10 ? 1 : 0)}h`;
}

function formatNumber(value: number) {
  return new Intl.NumberFormat("en-US").format(value);
}

function formatPercent(value: number) {
  return new Intl.NumberFormat("en-US", {
    maximumFractionDigits: 1,
    style: "percent",
  }).format(value);
}
