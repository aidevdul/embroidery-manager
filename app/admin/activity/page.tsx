import { PageHeader } from "@/app/components/PageHeader";
import { requirePermission } from "@/app/lib/auth";
import { labelFromValue } from "@/app/lib/options";
import { prisma } from "@/app/lib/prisma";

export const dynamic = "force-dynamic";

export default async function AdminActivityPage() {
  await requirePermission("viewActivityLogs");

  const [logs, totalLogs] = await Promise.all([
    prisma.activityLog.findMany({
      orderBy: { createdAt: "desc" },
      take: 200,
    }),
    prisma.activityLog.count(),
  ]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Activity Log"
        description="Review important account, production, machine, inventory, and order activity."
      />

      <section className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-semibold text-slate-950">Recent Activity</h2>
            <p className="mt-1 text-sm text-slate-500">
              Showing the latest {logs.length} of {totalLogs} log entries.
            </p>
          </div>
          <span className="inline-flex rounded-full bg-slate-100 px-3 py-1 text-sm font-semibold text-slate-600">
            Owner only
          </span>
        </div>
      </section>

      <section className="overflow-hidden rounded-lg border border-slate-200 bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[900px] text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500">
              <tr>
                <th className="px-5 py-3">Timestamp</th>
                <th className="px-5 py-3">User</th>
                <th className="px-5 py-3">Action</th>
                <th className="px-5 py-3">Affected record</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {logs.map((log) => (
                <tr key={log.id}>
                  <td className="px-5 py-4 text-slate-600">
                    {formatDateTime(log.createdAt)}
                  </td>
                  <td className="px-5 py-4">
                    <div className="font-medium text-slate-950">
                      {log.userName ?? "Unknown user"}
                    </div>
                    <div className="text-slate-500">
                      {log.userEmail ?? "Account removed or unavailable"}
                    </div>
                  </td>
                  <td className="px-5 py-4">
                    <span className="inline-flex rounded-full bg-emerald-100 px-2.5 py-1 text-xs font-semibold text-emerald-800">
                      {labelFromValue(log.action)}
                    </span>
                  </td>
                  <td className="px-5 py-4">
                    <div className="font-medium text-slate-950">
                      {log.recordLabel}
                    </div>
                    <div className="text-slate-500">
                      {log.recordType}
                      {log.recordId ? ` - ${log.recordId}` : ""}
                    </div>
                  </td>
                </tr>
              ))}
              {logs.length === 0 ? (
                <tr>
                  <td className="px-5 py-8 text-slate-500" colSpan={4}>
                    No activity has been recorded yet.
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

function formatDateTime(value: Date) {
  return new Intl.DateTimeFormat("en-US", {
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    month: "short",
    second: "2-digit",
    year: "numeric",
  }).format(value);
}
