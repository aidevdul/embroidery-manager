import Link from "next/link";
import { PageHeader } from "@/app/components/PageHeader";
import { requirePermission } from "@/app/lib/auth";
import { prisma } from "@/app/lib/prisma";

export const dynamic = "force-dynamic";

const exportCards = [
  {
    dataset: "customers",
    description: "Customer contact details and order counts.",
    label: "Customers",
  },
  {
    dataset: "orders",
    description: "Order status, customer, due date, totals, jobs, and payments.",
    label: "Orders",
  },
  {
    dataset: "jobs",
    description: "Production workflow, machines, stitch counts, files, and materials.",
    label: "Jobs",
  },
  {
    dataset: "inventory",
    description: "Stock levels, reorder points, cost, suppliers, and movement counts.",
    label: "Inventory",
  },
] as const;

export default async function AdminBackupsPage() {
  await requirePermission("manageBackups");

  const [customers, orders, jobs, inventory] = await Promise.all([
    prisma.customer.count(),
    prisma.order.count(),
    prisma.job.count(),
    prisma.inventoryItem.count(),
  ]);
  const counts = { customers, inventory, jobs, orders };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Database Backups"
        description="Owner tools for data exports and Supabase backup procedures."
      />

      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {exportCards.map((card) => (
          <article
            className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm"
            key={card.dataset}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="font-semibold text-slate-950">{card.label}</h2>
                <p className="mt-1 text-sm text-slate-500">
                  {card.description}
                </p>
              </div>
              <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-600">
                {counts[card.dataset]}
              </span>
            </div>
            <Link
              className="mt-5 inline-flex w-full items-center justify-center rounded-md bg-emerald-700 px-4 py-2 text-sm font-semibold text-white transition hover:bg-emerald-800"
              href={`/admin/backups/export?dataset=${card.dataset}`}
            >
              Export CSV
            </Link>
          </article>
        ))}
      </section>

      <section className="rounded-lg border border-slate-200 bg-white shadow-sm">
        <div className="border-b border-slate-200 px-5 py-4">
          <h2 className="font-semibold text-slate-950">
            Supabase Backup Checklist
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            Use CSV exports for quick operational snapshots. Use Supabase
            backups or CLI dumps for recoverable database backups.
          </p>
        </div>
        <div className="grid gap-0 divide-y divide-slate-100 lg:grid-cols-3 lg:divide-x lg:divide-y-0">
          <InstructionCard
            title="Daily backups"
            text="Open Supabase Dashboard, then Database > Backups. Review the available restore points for your plan and restore to the closest backup before the issue."
          />
          <InstructionCard
            title="Point-in-time recovery"
            text="For production stores that need tighter recovery windows, enable PITR on a paid plan and confirm the earliest and latest recovery points before restoring."
          />
          <InstructionCard
            title="Storage files"
            text="Database backups include Storage metadata, not the uploaded objects themselves. Back up the embroidery-files bucket separately when preserving job artwork and stitch files."
          />
        </div>
      </section>

      <section className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
        <h2 className="font-semibold text-slate-950">Manual CLI Backup</h2>
        <p className="mt-1 text-sm text-slate-500">
          For an off-site logical export, install the Supabase CLI, link the
          project or provide a database URL, and store the resulting file in a
          private backup location.
        </p>
        <pre className="mt-4 overflow-x-auto rounded-md bg-slate-950 p-4 text-sm text-slate-100">
          <code>{`supabase db dump --db-url "$DATABASE_URL" --file backups/stitchops-schema.sql
supabase db dump --db-url "$DATABASE_URL" --data-only --file backups/stitchops-data.sql`}</code>
        </pre>
        <div className="mt-4 rounded-md border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          Keep database dumps, CSV files, and Storage bucket copies out of
          public repositories.
        </div>
      </section>
    </div>
  );
}

function InstructionCard({ text, title }: { text: string; title: string }) {
  return (
    <div className="p-5">
      <h3 className="font-semibold text-slate-950">{title}</h3>
      <p className="mt-2 text-sm leading-6 text-slate-600">{text}</p>
    </div>
  );
}
