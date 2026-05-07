import { createCustomer } from "@/app/actions";
import {
  FormActions,
  TextAreaField,
  TextField,
} from "@/app/components/FormFields";
import { PageHeader } from "@/app/components/PageHeader";

export default function NewCustomerPage() {
  return (
    <div className="space-y-6">
      <PageHeader title="New Customer" />

      <form
        action={createCustomer}
        className="space-y-6 rounded-lg border border-slate-200 bg-white p-6 shadow-sm"
      >
        <div className="grid gap-5 md:grid-cols-2">
          <TextField label="Name" name="name" required />
          <TextField label="Company" name="company" />
          <TextField label="Email" name="email" type="email" />
          <TextField label="Phone" name="phone" type="tel" />
        </div>
        <TextAreaField label="Address" name="address" rows={3} />
        <TextAreaField label="Notes" name="notes" rows={4} />
        <FormActions cancelHref="/customers" submitLabel="Create customer" />
      </form>
    </div>
  );
}
