import { notFound } from "next/navigation";
import { updateCustomer } from "@/app/actions";
import {
  FormActions,
  TextAreaField,
  TextField,
} from "@/app/components/FormFields";
import { PageHeader } from "@/app/components/PageHeader";
import { prisma } from "@/app/lib/prisma";

export const dynamic = "force-dynamic";

export default async function EditCustomerPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const customer = await prisma.customer.findUnique({ where: { id } });

  if (!customer) {
    notFound();
  }

  return (
    <div className="space-y-6">
      <PageHeader title="Edit Customer" />

      <form
        action={updateCustomer.bind(null, customer.id)}
        className="space-y-6 rounded-lg border border-slate-200 bg-white p-6 shadow-sm"
      >
        <div className="grid gap-5 md:grid-cols-2">
          <TextField
            defaultValue={customer.name}
            label="Name"
            name="name"
            required
          />
          <TextField
            defaultValue={customer.company}
            label="Company"
            name="company"
          />
          <TextField
            defaultValue={customer.email}
            label="Email"
            name="email"
            type="email"
          />
          <TextField
            defaultValue={customer.phone}
            label="Phone"
            name="phone"
            type="tel"
          />
        </div>
        <TextAreaField
          defaultValue={customer.address}
          label="Address"
          name="address"
          rows={3}
        />
        <TextAreaField
          defaultValue={customer.notes}
          label="Notes"
          name="notes"
          rows={4}
        />
        <FormActions cancelHref="/customers" submitLabel="Save customer" />
      </form>
    </div>
  );
}
