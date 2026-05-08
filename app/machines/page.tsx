import Link from "next/link";
import {
  completeMachineJob,
  exitMachineMaintenanceMode,
  pauseMachineJob,
  resumeMachineJob,
  setMachineMaintenanceMode,
  startMachineJob,
} from "@/app/actions";
import { PageHeader } from "@/app/components/PageHeader";
import { requireUser } from "@/app/lib/auth";
import { formatDate } from "@/app/lib/format";
import { can } from "@/app/lib/permissions";
import { prisma } from "@/app/lib/prisma";

export const dynamic = "force-dynamic";

const monitorJobStatuses = [
  "RUNNING",
  "QUEUED",
  "MATERIAL_READY",
  "APPROVAL",
  "DIGITIZING",
  "ARTWORK",
  "NEW",
  "PACKED",
] as const;

const statusRank = new Map<string, number>(
  monitorJobStatuses.map((status, index) => [status, index]),
);

const machineSkins: Record<
  string,
  {
    accent: string;
    badge: string;
    border: string;
    glow: string;
    label: string;
    progress: string;
  }
> = {
  RUNNING: {
    accent: "bg-emerald-400",
    badge: "bg-emerald-400 text-emerald-950",
    border: "border-emerald-400",
    glow: "shadow-emerald-900/30",
    label: "Running",
    progress: "bg-emerald-400",
  },
  AVAILABLE: {
    accent: "bg-amber-300",
    badge: "bg-amber-300 text-amber-950",
    border: "border-amber-300",
    glow: "shadow-amber-900/20",
    label: "Idle",
    progress: "bg-amber-300",
  },
  MAINTENANCE: {
    accent: "bg-red-500",
    badge: "bg-red-500 text-white",
    border: "border-red-500",
    glow: "shadow-red-900/30",
    label: "Maintenance",
    progress: "bg-red-500",
  },
  OFFLINE: {
    accent: "bg-slate-400",
    badge: "bg-slate-500 text-white",
    border: "border-slate-500",
    glow: "shadow-slate-900/20",
    label: "Offline",
    progress: "bg-slate-400",
  },
};

type MonitorJob = Awaited<ReturnType<typeof getAssignedJobs>>[number];

async function getAssignedJobs() {
  return prisma.job.findMany({
    include: {
      order: {
        include: {
          customer: true,
        },
      },
    },
    where: {
      machineId: { not: null },
      status: { in: [...monitorJobStatuses] },
    },
  });
}

function getTodayStart() {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return today;
}

function compareJobs(a: MonitorJob, b: MonitorJob) {
  const rankA = statusRank.get(a.status) ?? 99;
  const rankB = statusRank.get(b.status) ?? 99;

  if (rankA !== rankB) {
    return rankA - rankB;
  }

  const dueA = a.order.dueDate?.getTime() ?? Number.MAX_SAFE_INTEGER;
  const dueB = b.order.dueDate?.getTime() ?? Number.MAX_SAFE_INTEGER;

  if (dueA !== dueB) {
    return dueA - dueB;
  }

  return b.updatedAt.getTime() - a.updatedAt.getTime();
}

function getCurrentJobsByMachine(jobs: MonitorJob[]) {
  const jobsByMachine = new Map<string, MonitorJob>();

  for (const job of [...jobs].sort(compareJobs)) {
    if (job.machineId && !jobsByMachine.has(job.machineId)) {
      jobsByMachine.set(job.machineId, job);
    }
  }

  return jobsByMachine;
}

function estimateFinish(job: MonitorJob | undefined) {
  if (!job?.startedAt || !job.stitchCount) {
    return null;
  }

  const stitchesPerMinute = 650;
  const runtimeMinutes = Math.max(15, job.stitchCount / stitchesPerMinute);

  return new Date(job.startedAt.getTime() + runtimeMinutes * 60 * 1000);
}

function getProgress(job: MonitorJob | undefined) {
  if (!job) {
    return 0;
  }

  if (job.status === "RUNNING" && job.startedAt && job.stitchCount) {
    const finish = estimateFinish(job);
    const duration = finish
      ? finish.getTime() - job.startedAt.getTime()
      : 60 * 60 * 1000;
    const elapsed = Date.now() - job.startedAt.getTime();

    return Math.min(99, Math.max(8, Math.round((elapsed / duration) * 100)));
  }

  const statusProgress: Record<string, number> = {
    NEW: 5,
    ARTWORK: 12,
    DIGITIZING: 24,
    APPROVAL: 34,
    MATERIAL_READY: 46,
    QUEUED: job.startedAt ? 58 : 50,
    PACKED: 92,
  };

  return statusProgress[job.status] ?? 0;
}

function formatDateTime(value: Date | null | undefined) {
  if (!value) {
    return "Not started";
  }

  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(value);
}

function isOverdue(job: MonitorJob | undefined) {
  if (!job?.order.dueDate) {
    return false;
  }

  return job.order.dueDate < getTodayStart();
}

export default async function MachinesPage() {
  const [machines, assignedJobs, user] = await Promise.all([
    prisma.machine.findMany({
      orderBy: { number: "asc" },
    }),
    getAssignedJobs(),
    requireUser(),
  ]);
  const canManageMachines = can(user.role, "manageMachines");
  const canUpdateMachineStatus = can(user.role, "updateMachineStatus");

  const currentJobsByMachine = getCurrentJobsByMachine(assignedJobs);
  const activeAssignedCounts = assignedJobs.reduce<Record<string, number>>(
    (counts, job) => {
      if (job.machineId) {
        counts[job.machineId] = (counts[job.machineId] ?? 0) + 1;
      }

      return counts;
    },
    {},
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Machine Production Monitor"
        description="Live floor view for embroidery machine status, current job timing, stitch load, and production controls."
      />

      <section className="rounded-xl border border-slate-800 bg-slate-950 p-4 shadow-lg">
        <div className="mb-4 flex flex-col gap-3 border-b border-slate-800 pb-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-emerald-300">
              Factory floor
            </p>
            <h2 className="mt-1 text-xl font-semibold text-white">
              5-machine embroidery line
            </h2>
          </div>
          <div className="grid grid-cols-2 gap-2 text-xs font-semibold uppercase tracking-wide text-slate-300 sm:grid-cols-4">
            <LegendDot color="bg-emerald-400" label="Running" />
            <LegendDot color="bg-amber-300" label="Idle" />
            <LegendDot color="bg-red-500" label="Maintenance" />
            <LegendDot color="bg-slate-400" label="Offline" />
          </div>
        </div>

        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-5">
          {machines.map((machine) => {
            const currentJob = currentJobsByMachine.get(machine.id);

            return (
              <MachineCard
                activeJobCount={activeAssignedCounts[machine.id] ?? 0}
                canManageMachines={canManageMachines}
                canUpdateMachineStatus={canUpdateMachineStatus}
                currentJob={currentJob}
                key={machine.id}
                machine={machine}
              />
            );
          })}
        </div>
      </section>
    </div>
  );
}

function MachineCard({
  activeJobCount,
  canManageMachines,
  canUpdateMachineStatus,
  currentJob,
  machine,
}: {
  activeJobCount: number;
  canManageMachines: boolean;
  canUpdateMachineStatus: boolean;
  currentJob: MonitorJob | undefined;
  machine: {
    id: string;
    name: string;
    number: number;
    model: string | null;
    status: string;
  };
}) {
  const skin = machineSkins[machine.status] ?? machineSkins.OFFLINE;
  const progress = getProgress(currentJob);
  const finish = estimateFinish(currentJob);
  const overdue = isOverdue(currentJob);
  const isMaintenance = machine.status === "MAINTENANCE";
  const isOffline = machine.status === "OFFLINE";
  const isRunning = currentJob?.status === "RUNNING";
  const isPaused = currentJob?.status === "QUEUED" && Boolean(currentJob.startedAt);
  const canStart =
    Boolean(currentJob) &&
    !currentJob?.startedAt &&
    !isRunning &&
    !isMaintenance &&
    !isOffline;
  const canPause = isRunning && machine.status === "RUNNING";
  const canResume = isPaused && !isMaintenance && !isOffline;
  const canComplete = isRunning && !isMaintenance;

  return (
    <article
      className={`flex min-h-[37rem] flex-col overflow-hidden rounded-xl border ${skin.border} bg-slate-900 shadow-xl ${skin.glow}`}
    >
      <div className={`h-2 ${skin.accent}`} />
      <div className="flex flex-1 flex-col p-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="font-mono text-xs uppercase tracking-widest text-slate-400">
              Machine {machine.number}
            </p>
            <h3 className="mt-1 text-lg font-semibold text-white">
              {machine.name}
            </h3>
            <p className="mt-1 text-xs text-slate-400">
              {machine.model ?? "No model set"}
            </p>
          </div>
          <span
            className={`rounded-full px-2.5 py-1 text-xs font-bold uppercase tracking-wide ${skin.badge}`}
          >
            {skin.label}
          </span>
        </div>

        <div className="mt-5 rounded-lg border border-slate-700 bg-slate-950 p-3">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs font-semibold uppercase tracking-widest text-slate-500">
                Current job
              </p>
              <p className="mt-1 font-semibold text-white">
                {currentJob?.name ?? "Standby"}
              </p>
              <p className="mt-1 text-sm text-slate-400">
                {currentJob?.designName ?? "No active job assigned"}
              </p>
            </div>
            {overdue ? (
              <span className="rounded-full bg-red-500 px-2.5 py-1 text-xs font-bold uppercase text-white">
                Overdue
              </span>
            ) : null}
          </div>

          <div className="mt-4 h-3 overflow-hidden rounded-full bg-slate-800">
            <div
              className={`h-full rounded-full ${skin.progress}`}
              style={{ width: `${progress}%` }}
            />
          </div>
          <div className="mt-2 flex items-center justify-between font-mono text-xs text-slate-400">
            <span>Progress</span>
            <span>{progress}%</span>
          </div>
        </div>

        <dl className="mt-4 grid gap-2 text-sm">
          <MonitorRow
            label="Customer"
            value={currentJob?.order.customer.name ?? "Unassigned"}
          />
          <MonitorRow
            label="Order"
            value={currentJob?.order.orderNumber ?? "No order"}
          />
          <MonitorRow
            label="Start"
            value={formatDateTime(currentJob?.startedAt)}
          />
          <MonitorRow
            label="Est. finish"
            value={finish ? formatDateTime(finish) : "Waiting for run data"}
          />
          <MonitorRow
            label="Stitches"
            value={
              currentJob?.stitchCount
                ? currentJob.stitchCount.toLocaleString()
                : "Not set"
            }
          />
          <MonitorRow
            label="Due"
            urgent={overdue}
            value={formatDate(currentJob?.order.dueDate)}
          />
          <MonitorRow
            label="Queue"
            value={`${activeJobCount} assigned ${activeJobCount === 1 ? "job" : "jobs"}`}
          />
        </dl>

        {canUpdateMachineStatus || canManageMachines ? (
          <div className="mt-auto pt-5">
            {canUpdateMachineStatus ? (
              <div className="grid grid-cols-2 gap-2">
                <MachineControl
                  action={startMachineJob.bind(null, machine.id)}
                  disabled={!canStart}
                  label="Start Job"
                />
                <MachineControl
                  action={pauseMachineJob.bind(null, machine.id)}
                  disabled={!canPause}
                  label="Pause Job"
                />
                <MachineControl
                  action={resumeMachineJob.bind(null, machine.id)}
                  disabled={!canResume}
                  label="Resume Job"
                />
                <MachineControl
                  action={completeMachineJob.bind(null, machine.id)}
                  disabled={!canComplete}
                  label="Complete Job"
                  variant="success"
                />
              </div>
            ) : null}
            <div className="mt-2 grid grid-cols-[1fr_auto] gap-2">
              {canUpdateMachineStatus && isMaintenance ? (
                <MachineControl
                  action={exitMachineMaintenanceMode.bind(null, machine.id)}
                  label="Exit Maintenance"
                />
              ) : null}
              {canUpdateMachineStatus && !isMaintenance ? (
                <MachineControl
                  action={setMachineMaintenanceMode.bind(null, machine.id)}
                  label="Maintenance Mode"
                  variant="danger"
                />
              ) : null}
              {canManageMachines ? (
                <Link
                  href={`/machines/${machine.id}/edit`}
                  className="inline-flex items-center justify-center rounded-md border border-slate-600 px-3 py-2 text-xs font-semibold text-slate-200 transition hover:bg-slate-800"
                >
                  Edit
                </Link>
              ) : null}
            </div>
          </div>
        ) : null}
      </div>
    </article>
  );
}

function MonitorRow({
  label,
  urgent = false,
  value,
}: {
  label: string;
  urgent?: boolean;
  value: string;
}) {
  return (
    <div className="flex items-start justify-between gap-3 rounded-md bg-slate-950/70 px-3 py-2">
      <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">
        {label}
      </dt>
      <dd
        className={`max-w-[9rem] text-right font-medium ${
          urgent ? "text-red-300" : "text-slate-100"
        }`}
      >
        {value}
      </dd>
    </div>
  );
}

function MachineControl({
  action,
  disabled = false,
  label,
  variant = "default",
}: {
  action: () => Promise<void>;
  disabled?: boolean;
  label: string;
  variant?: "default" | "danger" | "success";
}) {
  const variantClasses = {
    default: "border-slate-600 text-slate-100 hover:bg-slate-800",
    danger: "border-red-500 text-red-200 hover:bg-red-950",
    success: "border-emerald-500 text-emerald-200 hover:bg-emerald-950",
  };

  return (
    <form action={action}>
      <button
        className={`w-full rounded-md border px-3 py-2 text-xs font-semibold uppercase tracking-wide transition disabled:cursor-not-allowed disabled:border-slate-800 disabled:text-slate-600 disabled:hover:bg-transparent ${variantClasses[variant]}`}
        disabled={disabled}
        type="submit"
      >
        {label}
      </button>
    </form>
  );
}

function LegendDot({ color, label }: { color: string; label: string }) {
  return (
    <div className="flex items-center gap-2">
      <span className={`h-2.5 w-2.5 rounded-full ${color}`} />
      <span>{label}</span>
    </div>
  );
}
