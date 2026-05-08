import Link from "next/link";
import { deleteJob, updateJobStatus } from "@/app/actions";
import { DeleteButton } from "@/app/components/DeleteButton";
import { PageHeader } from "@/app/components/PageHeader";
import { StatusBadge } from "@/app/components/StatusBadge";
import { requireUser } from "@/app/lib/auth";
import { formatDate } from "@/app/lib/format";
import { JOB_STATUS_OPTIONS, labelFromValue } from "@/app/lib/options";
import { can } from "@/app/lib/permissions";
import { prisma } from "@/app/lib/prisma";

export const dynamic = "force-dynamic";

const terminalStatuses = new Set(["DELIVERED", "CANCELLED"]);

function getTodayStart() {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return today;
}

function isOverdue(dueDate: Date | null, status: string) {
  if (!dueDate || terminalStatuses.has(status)) {
    return false;
  }

  return dueDate < getTodayStart();
}

type WorkflowJob = Awaited<ReturnType<typeof getJobs>>[number];

async function getJobs() {
  return prisma.job.findMany({
    include: {
      machine: true,
      order: {
        include: {
          customer: true,
        },
      },
    },
    orderBy: [
      { order: { dueDate: "asc" } },
      { updatedAt: "desc" },
    ],
  });
}

export default async function JobsPage() {
  const [jobs, user] = await Promise.all([getJobs(), requireUser()]);
  const canManageJobs = can(user.role, "manageJobs");
  const canUpdateJobStatus = can(user.role, "updateJobStatus");

  const jobsByStatus = JOB_STATUS_OPTIONS.map((status) => ({
    status,
    jobs: jobs.filter((job) => job.status === status),
  }));

  return (
    <div className="space-y-6">
      <PageHeader
        title="Production Workflow"
        description="Move embroidery jobs through artwork, digitizing, machine production, QC, packing, and delivery."
        actionHref={canManageJobs ? "/jobs/new" : undefined}
        actionLabel={canManageJobs ? "New job" : undefined}
      />

      <div className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm">
        <div className="flex flex-wrap items-center gap-3 text-sm text-slate-600">
          <span className="font-medium text-slate-950">
            {jobs.length} total jobs
          </span>
          <span className="h-1 w-1 rounded-full bg-slate-300" />
          <span>
            {
              jobs.filter((job) => isOverdue(job.order.dueDate, job.status))
                .length
            }{" "}
            overdue
          </span>
          <span className="h-1 w-1 rounded-full bg-slate-300" />
          <span>
            {jobs.filter((job) => !job.machineId).length} unassigned machines
          </span>
        </div>
      </div>

      <div className="overflow-x-auto pb-4">
        <div className="grid min-w-max grid-cols-[repeat(11,20rem)] gap-4">
          {jobsByStatus.map((column) => (
            <section
              key={column.status}
              className="flex max-h-[calc(100vh-15rem)] flex-col rounded-lg border border-slate-200 bg-slate-50"
            >
              <div className="sticky top-0 z-10 border-b border-slate-200 bg-slate-50 px-4 py-3">
                <div className="flex items-center justify-between gap-3">
                  <StatusBadge value={column.status} />
                  <span className="rounded-full bg-white px-2.5 py-1 text-xs font-semibold text-slate-600 shadow-sm">
                    {column.jobs.length}
                  </span>
                </div>
              </div>

              <div className="space-y-3 overflow-y-auto p-3">
                {column.jobs.map((job) => (
                  <JobCard
                    canManageJobs={canManageJobs}
                    canUpdateJobStatus={canUpdateJobStatus}
                    job={job}
                    key={job.id}
                  />
                ))}
                {column.jobs.length === 0 ? (
                  <div className="rounded-md border border-dashed border-slate-300 bg-white px-4 py-8 text-center text-sm text-slate-500">
                    No {labelFromValue(column.status).toLowerCase()} jobs.
                  </div>
                ) : null}
              </div>
            </section>
          ))}
        </div>
      </div>
    </div>
  );
}

function JobCard({
  canManageJobs,
  canUpdateJobStatus,
  job,
}: {
  canManageJobs: boolean;
  canUpdateJobStatus: boolean;
  job: WorkflowJob;
}) {
  const currentIndex = JOB_STATUS_OPTIONS.indexOf(job.status);
  const previousStatus =
    currentIndex > 0 ? JOB_STATUS_OPTIONS[currentIndex - 1] : null;
  const nextStatus =
    currentIndex >= 0 && currentIndex < JOB_STATUS_OPTIONS.length - 1
      ? JOB_STATUS_OPTIONS[currentIndex + 1]
      : null;
  const overdue = isOverdue(job.order.dueDate, job.status);

  return (
    <article
      className={`rounded-lg border bg-white p-4 shadow-sm ${
        overdue ? "border-red-300 ring-2 ring-red-100" : "border-slate-200"
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 className="font-semibold leading-6 text-slate-950">
            {job.name}
          </h3>
          <p className="mt-1 text-sm text-slate-500">
            {job.designName ?? "No design name"}
          </p>
        </div>
        {overdue ? (
          <span className="rounded-full bg-red-100 px-2.5 py-1 text-xs font-semibold text-red-700">
            Overdue
          </span>
        ) : null}
      </div>

      <dl className="mt-4 space-y-3 text-sm">
        <InfoRow label="Customer" value={job.order.customer.name} />
        <InfoRow
          label="Order"
          value={`${job.order.orderNumber} - ${job.order.title}`}
        />
        <InfoRow label="Due" value={formatDate(job.order.dueDate)} />
        <InfoRow label="Machine" value={job.machine?.name ?? "Unassigned"} />
        <InfoRow label="Quantity" value={job.quantity.toString()} />
        <InfoRow
          label="Stitches"
          value={job.stitchCount?.toLocaleString() ?? "Not set"}
        />
      </dl>

      {canUpdateJobStatus ? (
        <div className="mt-4 grid grid-cols-2 gap-2">
          {previousStatus && job.status !== "CANCELLED" ? (
            <StatusButton
              jobId={job.id}
              label="Back"
              status={previousStatus}
              title={`Move to ${labelFromValue(previousStatus)}`}
            />
          ) : null}
          {nextStatus && job.status !== "CANCELLED" ? (
            <StatusButton
              jobId={job.id}
              label="Advance"
              status={nextStatus}
              title={`Move to ${labelFromValue(nextStatus)}`}
            />
          ) : null}
          {job.status === "CANCELLED" ? (
            <StatusButton
              jobId={job.id}
              label="Reopen"
              status="NEW"
              title="Move to New"
            />
          ) : null}
          {!terminalStatuses.has(job.status) ? (
            <StatusButton
              jobId={job.id}
              label="Cancel"
              status="CANCELLED"
              title="Cancel job"
              variant="danger"
            />
          ) : null}
        </div>
      ) : null}

      {canManageJobs ? (
        <div className="mt-4 flex items-center justify-between gap-2 border-t border-slate-100 pt-3">
          <div className="flex flex-wrap gap-2">
            <Link
              href={`/jobs/${job.id}`}
              className="rounded-md border border-emerald-200 px-3 py-1.5 text-sm font-medium text-emerald-700 transition hover:bg-emerald-50"
            >
              Files
            </Link>
            <Link
              href={`/jobs/${job.id}/edit`}
              className="rounded-md border border-slate-300 px-3 py-1.5 text-sm font-medium text-slate-700 transition hover:bg-slate-100"
            >
              Edit
            </Link>
          </div>
          <DeleteButton action={deleteJob.bind(null, job.id)} />
        </div>
      ) : null}
    </article>
  );
}

function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-start justify-between gap-3">
      <dt className="text-slate-500">{label}</dt>
      <dd className="max-w-[11rem] text-right font-medium text-slate-800">
        {value}
      </dd>
    </div>
  );
}

function StatusButton({
  jobId,
  label,
  status,
  title,
  variant = "default",
}: {
  jobId: string;
  label: string;
  status: (typeof JOB_STATUS_OPTIONS)[number];
  title: string;
  variant?: "default" | "danger";
}) {
  const className =
    variant === "danger"
      ? "rounded-md border border-red-200 px-3 py-2 text-xs font-semibold text-red-700 transition hover:bg-red-50"
      : "rounded-md border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-100";

  return (
    <form action={updateJobStatus.bind(null, jobId, status)}>
      <button className={className} title={title} type="submit">
        {label}
      </button>
    </form>
  );
}
