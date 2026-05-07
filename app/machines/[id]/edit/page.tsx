import { notFound } from "next/navigation";
import { updateMachine } from "@/app/actions";
import {
  FormActions,
  SelectField,
  TextAreaField,
  TextField,
} from "@/app/components/FormFields";
import { PageHeader } from "@/app/components/PageHeader";
import { MACHINE_STATUS_OPTIONS } from "@/app/lib/options";
import { prisma } from "@/app/lib/prisma";

export const dynamic = "force-dynamic";

export default async function EditMachinePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const machine = await prisma.machine.findUnique({ where: { id } });

  if (!machine) {
    notFound();
  }

  return (
    <div className="space-y-6">
      <PageHeader title="Edit Machine" />

      <form
        action={updateMachine.bind(null, machine.id)}
        className="space-y-6 rounded-lg border border-slate-200 bg-white p-6 shadow-sm"
      >
        <div className="grid gap-5 md:grid-cols-2">
          <TextField
            defaultValue={machine.number}
            label="Machine number"
            min={1}
            name="number"
            required
            type="number"
          />
          <TextField
            defaultValue={machine.name}
            label="Name"
            name="name"
            required
          />
          <TextField
            defaultValue={machine.model}
            label="Model"
            name="model"
          />
          <TextField
            defaultValue={machine.serialNumber}
            label="Serial number"
            name="serialNumber"
          />
          <SelectField
            defaultValue={machine.status}
            label="Status"
            name="status"
            options={MACHINE_STATUS_OPTIONS}
            required
          />
        </div>
        <TextAreaField
          defaultValue={machine.notes}
          label="Notes"
          name="notes"
          rows={4}
        />
        <FormActions cancelHref="/machines" submitLabel="Save machine" />
      </form>
    </div>
  );
}
