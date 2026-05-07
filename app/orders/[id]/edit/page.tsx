import { notFound } from "next/navigation";
import { updateOrder } from "@/app/actions";
import {
  FormActions,
  SelectField,
  TextAreaField,
  TextField,
} from "@/app/components/FormFields";
import { PageHeader } from "@/app/components/PageHeader";
import { toDateInputValue } from "@/app/lib/format";
import { ORDER_STATUS_OPTIONS } from "@/app/lib/options";
import { prisma } from "@/app/lib/prisma";

export const dynamic = "force-dynamic";

export default async function EditOrderPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const [order, customers] = await Promise.all([
    prisma.order.findUnique({ where: { id } }),
    prisma.customer.findMany({ orderBy: { name: "asc" } }),
  ]);

  if (!order) {
    notFound();
  }

  const customerOptions = customers.map((customer) => ({
    value: customer.id,
    label: customer.company
      ? `${customer.name} (${customer.company})`
      : customer.name,
  }));

  return (
    <div className="space-y-6">
      <PageHeader title="Edit Order" />

      <form
        action={updateOrder.bind(null, order.id)}
        className="space-y-6 rounded-lg border border-slate-200 bg-white p-6 shadow-sm"
      >
        <div className="grid gap-5 md:grid-cols-2">
          <TextField
            defaultValue={order.orderNumber}
            label="Order number"
            name="orderNumber"
            required
          />
          <SelectField
            defaultValue={order.customerId}
            label="Customer"
            name="customerId"
            options={customerOptions}
            required
          />
          <TextField
            defaultValue={order.title}
            label="Title"
            name="title"
            required
          />
          <TextField
            defaultValue={toDateInputValue(order.dueDate)}
            label="Due date"
            name="dueDate"
            type="date"
          />
          <SelectField
            defaultValue={order.status}
            label="Status"
            name="status"
            options={ORDER_STATUS_OPTIONS}
            required
          />
          <TextField
            defaultValue={order.totalAmount.toString()}
            label="Total amount"
            name="totalAmount"
            min={0}
            step="0.01"
            type="number"
          />
        </div>
        <TextAreaField
          defaultValue={order.description}
          label="Description"
          name="description"
          rows={4}
        />
        <FormActions cancelHref="/orders" submitLabel="Save order" />
      </form>
    </div>
  );
}
