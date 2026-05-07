import Link from "next/link";
import { createOrder } from "@/app/actions";
import {
  FormActions,
  SelectField,
  TextAreaField,
  TextField,
} from "@/app/components/FormFields";
import { PageHeader } from "@/app/components/PageHeader";
import { ORDER_STATUS_OPTIONS } from "@/app/lib/options";
import { prisma } from "@/app/lib/prisma";

export const dynamic = "force-dynamic";

export default async function NewOrderPage() {
  const customers = await prisma.customer.findMany({
    orderBy: { name: "asc" },
  });

  const customerOptions = customers.map((customer) => ({
    value: customer.id,
    label: customer.company
      ? `${customer.name} (${customer.company})`
      : customer.name,
  }));

  return (
    <div className="space-y-6">
      <PageHeader title="New Order" />

      {customers.length === 0 ? (
        <div className="rounded-lg border border-amber-200 bg-amber-50 p-5 text-sm text-amber-900">
          Add a customer before creating an order.{" "}
          <Link className="font-semibold underline" href="/customers/new">
            Create customer
          </Link>
        </div>
      ) : (
        <form
          action={createOrder}
          className="space-y-6 rounded-lg border border-slate-200 bg-white p-6 shadow-sm"
        >
          <div className="grid gap-5 md:grid-cols-2">
            <TextField label="Order number" name="orderNumber" />
            <SelectField
              label="Customer"
              name="customerId"
              options={customerOptions}
              required
            />
            <TextField label="Title" name="title" required />
            <TextField label="Due date" name="dueDate" type="date" />
            <SelectField
              defaultValue="OPEN"
              label="Status"
              name="status"
              options={ORDER_STATUS_OPTIONS}
              required
            />
            <TextField
              defaultValue="0"
              label="Total amount"
              name="totalAmount"
              min={0}
              step="0.01"
              type="number"
            />
          </div>
          <TextAreaField label="Description" name="description" rows={4} />
          <FormActions cancelHref="/orders" submitLabel="Create order" />
        </form>
      )}
    </div>
  );
}
