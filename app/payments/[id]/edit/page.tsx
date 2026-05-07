import { notFound } from "next/navigation";
import { updatePayment } from "@/app/actions";
import {
  FormActions,
  SelectField,
  TextAreaField,
  TextField,
} from "@/app/components/FormFields";
import { PageHeader } from "@/app/components/PageHeader";
import { toDateInputValue } from "@/app/lib/format";
import {
  PAYMENT_METHOD_OPTIONS,
  PAYMENT_STATUS_OPTIONS,
} from "@/app/lib/options";
import { prisma } from "@/app/lib/prisma";

export const dynamic = "force-dynamic";

export default async function EditPaymentPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const [payment, orders] = await Promise.all([
    prisma.payment.findUnique({ where: { id } }),
    prisma.order.findMany({
      include: { customer: true },
      orderBy: { createdAt: "desc" },
    }),
  ]);

  if (!payment) {
    notFound();
  }

  const orderOptions = orders.map((order) => ({
    value: order.id,
    label: `${order.orderNumber} - ${order.customer.name} - ${order.title}`,
  }));

  return (
    <div className="space-y-6">
      <PageHeader title="Edit Payment" />

      <form
        action={updatePayment.bind(null, payment.id)}
        className="space-y-6 rounded-lg border border-slate-200 bg-white p-6 shadow-sm"
      >
        <div className="grid gap-5 md:grid-cols-2">
          <SelectField
            defaultValue={payment.orderId}
            label="Order"
            name="orderId"
            options={orderOptions}
            required
          />
          <TextField
            defaultValue={payment.amount.toString()}
            label="Amount"
            min={0}
            name="amount"
            required
            step="0.01"
            type="number"
          />
          <SelectField
            defaultValue={payment.method}
            label="Method"
            name="method"
            options={PAYMENT_METHOD_OPTIONS}
            required
          />
          <SelectField
            defaultValue={payment.status}
            label="Status"
            name="status"
            options={PAYMENT_STATUS_OPTIONS}
            required
          />
          <TextField
            defaultValue={toDateInputValue(payment.paidAt)}
            label="Paid date"
            name="paidAt"
            type="date"
          />
          <TextField
            defaultValue={payment.reference}
            label="Reference"
            name="reference"
          />
        </div>
        <TextAreaField
          defaultValue={payment.notes}
          label="Notes"
          name="notes"
          rows={4}
        />
        <FormActions cancelHref="/payments" submitLabel="Save payment" />
      </form>
    </div>
  );
}
