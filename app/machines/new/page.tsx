import { createMachine } from "@/app/actions";
import {
  FormActions,
  SelectField,
  TextAreaField,
  TextField,
} from "@/app/components/FormFields";
import { PageHeader } from "@/app/components/PageHeader";
import { MACHINE_STATUS_OPTIONS } from "@/app/lib/options";

export default function NewMachinePage() {
  return (
    <div className="space-y-6">
      <PageHeader title="New Machine" />

      <form
        action={createMachine}
        className="space-y-6 rounded-lg border border-slate-200 bg-white p-6 shadow-sm"
      >
        <div className="grid gap-5 md:grid-cols-2">
          <TextField label="Machine number" min={1} name="number" required type="number" />
          <TextField label="Name" name="name" required />
          <TextField label="Model" name="model" />
          <TextField label="Serial number" name="serialNumber" />
          <SelectField
            defaultValue="AVAILABLE"
            label="Status"
            name="status"
            options={MACHINE_STATUS_OPTIONS}
            required
          />
        </div>
        <TextAreaField label="Notes" name="notes" rows={4} />
        <FormActions cancelHref="/machines" submitLabel="Create machine" />
      </form>
    </div>
  );
}
