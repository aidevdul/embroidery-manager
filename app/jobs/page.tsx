import Link from "next/link";
import { deleteJob } from "@/app/actions";
import { DeleteButton } from "@/app/components/DeleteButton";
import { PageHeader } from "@/app/components/PageHeader";
import { StatusBadge } from "@/app/components/StatusBadge";
import { prisma } from "@/app/lib/prisma";

export const dynamic = "force-dynamic";

export default async function JobsPage() {
  const jobs = await prisma.job.findMany({
    include: {
      machine: true,
      order: {
        include: {
          customer: true,
        },
      },
    },
    orderBy: { updatedAt: "desc" },
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title="Jobs"
        description="Manage production steps from artwork through delivery."
        actionHref="/jobs/new"
        actionLabel="New job"
      />

      <div className="overflow-hidden rounded-lg border border-slate-200 bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[980px] text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500">
              <tr>
                <th className="px-5 py-3">Job</th>
                <th className="px-5 py-3">Order</th>
                <th className="px-5 py-3">Machine</th>
                <th className="px-5 py-3">Qty</th>
                <th className="px-5 py-3">Stitches</th>
                <th className="px-5 py-3">Status</th>
                <th className="px-5 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {jobs.map((job) => (
                <tr key={job.id}>
                  <td className="px-5 py-4">
                    <div className="font-medium text-slate-950">
                      {job.name}
                    </div>
                    <div className="text-slate-600">
                      {job.designName ?? "No design name"}
                    </div>
                  </td>
                  <td className="px-5 py-4 text-slate-600">
                    {job.order.orderNumber} - {job.order.customer.name}
                  </td>
                  <td className="px-5 py-4 text-slate-600">
                    {job.machine?.name ?? "Unassigned"}
                  </td>
                  <td className="px-5 py-4 text-slate-600">{job.quantity}</td>
                  <td className="px-5 py-4 text-slate-600">
                    {job.stitchCount?.toLocaleString() ?? "Not set"}
                  </td>
                  <td className="px-5 py-4">
                    <StatusBadge value={job.status} />
                  </td>
                  <td className="px-5 py-4">
                    <div className="flex justify-end gap-2">
                      <Link
                        href={`/jobs/${job.id}/edit`}
                        className="rounded-md border border-slate-300 px-3 py-1.5 text-sm font-medium text-slate-700 transition hover:bg-slate-100"
                      >
                        Edit
                      </Link>
                      <DeleteButton action={deleteJob.bind(null, job.id)} />
                    </div>
                  </td>
                </tr>
              ))}
              {jobs.length === 0 ? (
                <tr>
                  <td className="px-5 py-8 text-slate-500" colSpan={7}>
                    No jobs yet.
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
