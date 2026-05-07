import Link from "next/link";
import { deleteMachine } from "@/app/actions";
import { DeleteButton } from "@/app/components/DeleteButton";
import { PageHeader } from "@/app/components/PageHeader";
import { StatusBadge } from "@/app/components/StatusBadge";
import { prisma } from "@/app/lib/prisma";

export const dynamic = "force-dynamic";

export default async function MachinesPage() {
  const machines = await prisma.machine.findMany({
    include: {
      _count: {
        select: { jobs: true },
      },
    },
    orderBy: { number: "asc" },
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title="Machines"
        description="Track the five embroidery machines and their assigned job history."
        actionHref="/machines/new"
        actionLabel="New machine"
      />

      <div className="overflow-hidden rounded-lg border border-slate-200 bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[820px] text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500">
              <tr>
                <th className="px-5 py-3">No.</th>
                <th className="px-5 py-3">Machine</th>
                <th className="px-5 py-3">Model</th>
                <th className="px-5 py-3">Serial</th>
                <th className="px-5 py-3">Status</th>
                <th className="px-5 py-3">Jobs</th>
                <th className="px-5 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {machines.map((machine) => (
                <tr key={machine.id}>
                  <td className="px-5 py-4 font-medium text-slate-950">
                    {machine.number}
                  </td>
                  <td className="px-5 py-4 font-medium text-slate-950">
                    {machine.name}
                  </td>
                  <td className="px-5 py-4 text-slate-600">
                    {machine.model ?? "Not set"}
                  </td>
                  <td className="px-5 py-4 text-slate-600">
                    {machine.serialNumber ?? "Not set"}
                  </td>
                  <td className="px-5 py-4">
                    <StatusBadge value={machine.status} />
                  </td>
                  <td className="px-5 py-4 text-slate-600">
                    {machine._count.jobs}
                  </td>
                  <td className="px-5 py-4">
                    <div className="flex justify-end gap-2">
                      <Link
                        href={`/machines/${machine.id}/edit`}
                        className="rounded-md border border-slate-300 px-3 py-1.5 text-sm font-medium text-slate-700 transition hover:bg-slate-100"
                      >
                        Edit
                      </Link>
                      <DeleteButton
                        action={deleteMachine.bind(null, machine.id)}
                      />
                    </div>
                  </td>
                </tr>
              ))}
              {machines.length === 0 ? (
                <tr>
                  <td className="px-5 py-8 text-slate-500" colSpan={7}>
                    No machines yet. Run the Prisma seed to create five.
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
