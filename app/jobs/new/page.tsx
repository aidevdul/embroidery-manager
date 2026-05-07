import Link from "next/link";
import { createJob } from "@/app/actions";
import {
  FormActions,
  SelectField,
  TextAreaField,
  TextField,
} from "@/app/components/FormFields";
import { PageHeader } from "@/app/components/PageHeader";
import { JOB_STATUS_OPTIONS } from "@/app/lib/options";
import { prisma } from "@/app/lib/prisma";

export const dynamic = "force-dynamic";

export default async function NewJobPage() {
  const [orders, machines] = await Promise.all([
    prisma.order.findMany({
      include: { customer: true },
      orderBy: { createdAt: "desc" },
    }),
    prisma.machine.findMany({ orderBy: { number: "asc" } }),
  ]);

  const orderOptions = orders.map((order) => ({
    value: order.id,
    label: `${order.orderNumber} - ${order.customer.name} - ${order.title}`,
  }));

  const machineOptions = machines
    .filter((machine) => machine.status !== "MAINTENANCE")
    .map((machine) => ({
      value: machine.id,
      label: `${machine.number}. ${machine.name}`,
    }));

  return (
    <div className="space-y-6">
      <PageHeader title="New Job" />

      {orders.length === 0 ? (
        <div className="rounded-lg border border-amber-200 bg-amber-50 p-5 text-sm text-amber-900">
          Create an order before scheduling a job.{" "}
          <Link className="font-semibold underline" href="/orders/new">
            Create order
          </Link>
        </div>
      ) : (
        <form
          action={createJob}
          className="space-y-6 rounded-lg border border-slate-200 bg-white p-6 shadow-sm"
        >
          <div className="grid gap-5 md:grid-cols-2">
            <TextField label="Job name" name="name" required />
            <SelectField
              label="Order"
              name="orderId"
              options={orderOptions}
              required
            />
            <SelectField
              label="Machine"
              name="machineId"
              options={machineOptions}
              placeholder="Unassigned"
            />
            <SelectField
              defaultValue="NEW"
              label="Status"
              name="status"
              options={JOB_STATUS_OPTIONS}
              required
            />
            <TextField label="Garment type" name="garmentType" />
            <TextField label="Design name" name="designName" />
            <TextField
              defaultValue={1}
              label="Quantity"
              min={1}
              name="quantity"
              type="number"
            />
            <TextField
              label="Stitch count"
              min={0}
              name="stitchCount"
              type="number"
            />
            <TextField label="Thread colors" name="threadColors" />
            <TextField label="Started" name="startedAt" type="date" />
            <TextField label="Completed" name="completedAt" type="date" />
          </div>
          <TextAreaField label="Notes" name="notes" rows={4} />
          <FormActions cancelHref="/jobs" submitLabel="Create job" />
        </form>
      )}
    </div>
  );
}
