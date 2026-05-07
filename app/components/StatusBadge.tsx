import { labelFromValue } from "@/app/lib/options";

const badgeClasses: Record<string, string> = {
  NEW: "bg-slate-100 text-slate-700",
  ARTWORK: "bg-violet-100 text-violet-700",
  DIGITIZING: "bg-fuchsia-100 text-fuchsia-700",
  APPROVAL: "bg-amber-100 text-amber-800",
  MATERIAL_READY: "bg-cyan-100 text-cyan-800",
  QUEUED: "bg-sky-100 text-sky-800",
  RUNNING: "bg-emerald-100 text-emerald-800",
  QC: "bg-indigo-100 text-indigo-800",
  PACKED: "bg-lime-100 text-lime-800",
  DELIVERED: "bg-green-100 text-green-800",
  CANCELLED: "bg-red-100 text-red-700",
  OPEN: "bg-sky-100 text-sky-800",
  IN_PROGRESS: "bg-emerald-100 text-emerald-800",
  READY: "bg-amber-100 text-amber-800",
  AVAILABLE: "bg-green-100 text-green-800",
  MAINTENANCE: "bg-orange-100 text-orange-800",
  OFFLINE: "bg-slate-200 text-slate-700",
  PENDING: "bg-amber-100 text-amber-800",
  PAID: "bg-green-100 text-green-800",
  FAILED: "bg-red-100 text-red-700",
  REFUNDED: "bg-cyan-100 text-cyan-800",
};

export function StatusBadge({ value }: { value: string }) {
  return (
    <span
      className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${
        badgeClasses[value] ?? "bg-slate-100 text-slate-700"
      }`}
    >
      {labelFromValue(value)}
    </span>
  );
}
