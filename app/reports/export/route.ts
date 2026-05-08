import { getCurrentUser } from "@/app/lib/auth";
import { can } from "@/app/lib/permissions";
import {
  getProductionReport,
  getReportPeriodLabel,
  parseReportPeriod,
  type ProductionReport,
  type ReportRow,
} from "@/app/lib/reports";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const user = await getCurrentUser();

  if (!user || !can(user.role, "viewReports")) {
    return new Response("Forbidden", { status: 403 });
  }

  const { searchParams } = new URL(request.url);
  const period = parseReportPeriod(searchParams.get("period") ?? undefined);
  const report = await getProductionReport(period);
  const csv = buildCsv(report);
  const dateStamp = new Date().toISOString().slice(0, 10);

  return new Response(csv, {
    headers: {
      "Content-Disposition": `attachment; filename="production-report-${period}-${dateStamp}.csv"`,
      "Content-Type": "text/csv; charset=utf-8",
    },
  });
}

function buildCsv(report: ProductionReport) {
  const rows = [
    ["Production Report", getReportPeriodLabel(report.period)],
    ["Start", report.start.toISOString()],
    ["End", report.end.toISOString()],
    [],
    ["Summary"],
    ["Metric", "Value"],
    ["Total orders", report.totalOrders],
    ["Completed jobs", report.completedJobs],
    ["Pending jobs", report.pendingJobs],
    ["Late jobs", report.lateJobs],
    ["Total stitch count", report.totalStitchCount],
    ["Total quantity produced", report.totalQuantityProduced],
    ["Machine utilization", formatPercent(report.machineUtilization)],
    ["Revenue collected", report.revenueCollected.toFixed(2)],
    [],
    ["Jobs Completed by Machine"],
    [
      "Machine",
      "Completed jobs",
      "Quantity produced",
      "Stitch count",
      "Runtime hours",
      "Utilization",
    ],
    ...report.machineRows.map((row) => rowToCsvFields(row, true)),
    [],
    ["Jobs Completed by Customer"],
    [
      "Customer",
      "Completed jobs",
      "Quantity produced",
      "Stitch count",
      "Revenue collected",
    ],
    ...report.customerRows.map((row) => rowToCsvFields(row, false)),
  ];

  return rows.map((row) => row.map(csvField).join(",")).join("\n");
}

function rowToCsvFields(row: ReportRow, includeUtilization: boolean) {
  const fields = [
    row.label,
    row.completedJobs,
    row.quantityProduced,
    row.stitchCount,
  ];

  if (includeUtilization) {
    return [
      ...fields,
      row.runtimeHours.toFixed(2),
      formatPercent(row.utilization),
    ];
  }

  return [...fields, row.revenueCollected.toFixed(2)];
}

function csvField(value: string | number) {
  const stringValue = String(value);

  if (!/[",\n]/.test(stringValue)) {
    return stringValue;
  }

  return `"${stringValue.replaceAll('"', '""')}"`;
}

function formatPercent(value: number) {
  return `${(value * 100).toFixed(1)}%`;
}
