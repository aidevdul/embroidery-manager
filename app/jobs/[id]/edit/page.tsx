import { notFound } from "next/navigation";
import { updateJob } from "@/app/actions";
import {
  FormActions,
  SelectField,
  TextAreaField,
  TextField,
} from "@/app/components/FormFields";
import { PageHeader } from "@/app/components/PageHeader";
import { toDateInputValue } from "@/app/lib/format";
import { JOB_STATUS_OPTIONS } from "@/app/lib/options";
import { prisma } from "@/app/lib/prisma";

export const dynamic = "force-dynamic";

export default async function EditJobPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const [job, orders, machines] = await Promise.all([
    prisma.job.findUnique({ where: { id } }),
    prisma.order.findMany({
      include: { customer: true },
      orderBy: { createdAt: "desc" },
    }),
    prisma.machine.findMany({ orderBy: { number: "asc" } }),
  ]);

  if (!job) {
    notFound();
  }

  const orderOptions = orders.map((order) => ({
    value: order.id,
    label: `${order.orderNumber} - ${order.customer.name} - ${order.title}`,
  }));

  const machineOptions = machines
    .filter(
      (machine) =>
        machine.status !== "MAINTENANCE" || machine.id === job.machineId,
    )
    .map((machine) => ({
      value: machine.id,
      label:
        machine.status === "MAINTENANCE"
          ? `${machine.number}. ${machine.name} (maintenance)`
          : `${machine.number}. ${machine.name}`,
    }));

  return (
    <div className="space-y-6">
      <PageHeader title="Edit Job" />

      <form
        action={updateJob.bind(null, job.id)}
        className="space-y-6 rounded-lg border border-slate-200 bg-white p-6 shadow-sm"
      >
        <div className="grid gap-5 md:grid-cols-2">
          <TextField
            defaultValue={job.name}
            label="Job name"
            name="name"
            required
          />
          <SelectField
            defaultValue={job.orderId}
            label="Order"
            name="orderId"
            options={orderOptions}
            required
          />
          <SelectField
            defaultValue={job.machineId}
            label="Machine"
            name="machineId"
            options={machineOptions}
            placeholder="Unassigned"
          />
          <SelectField
            defaultValue={job.status}
            label="Status"
            name="status"
            options={JOB_STATUS_OPTIONS}
            required
          />
          <TextField
            defaultValue={job.garmentType}
            label="Garment type"
            name="garmentType"
          />
          <TextField
            defaultValue={job.designName}
            label="Design name"
            name="designName"
          />
          <TextField
            defaultValue={job.quantity}
            label="Quantity"
            min={1}
            name="quantity"
            type="number"
          />
          <TextField
            defaultValue={job.stitchCount}
            label="Stitch count"
            min={0}
            name="stitchCount"
            type="number"
          />
          <TextField
            defaultValue={job.threadColors}
            label="Thread colors"
            name="threadColors"
          />
          <TextField
            defaultValue={toDateInputValue(job.startedAt)}
            label="Started"
            name="startedAt"
            type="date"
          />
          <TextField
            defaultValue={toDateInputValue(job.completedAt)}
            label="Completed"
            name="completedAt"
            type="date"
          />
        </div>
        <TextAreaField
          defaultValue={job.notes}
          label="Notes"
          name="notes"
          rows={4}
        />
        <FormActions cancelHref="/jobs" submitLabel="Save job" />
      </form>
    </div>
  );
}
