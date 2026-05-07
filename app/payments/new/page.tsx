import Link from "next/link";
import { createPayment } from "@/app/actions";
import {
  FormActions,
  SelectField,
  TextAreaField,
  TextField,
} from "@/app/components/FormFields";
import { PageHeader } from "@/app/components/PageHeader";
import {
  PAYMENT_METHOD_OPTIONS,
  PAYMENT_STATUS_OPTIONS,
} from "@/app/lib/options";
import { prisma } from "@/app/lib/prisma";

export const dynamic = "force-dynamic";

export default async function NewPaymentPage() {
  const orders = await prisma.order.findMany({
    include: { customer: true },
    orderBy: { createdAt: "desc" },
  });

  const orderOptions = orders.map((order) => ({
    value: order.id,
    label: `${order.orderNumber} - ${order.customer.name} - ${order.title}`,
  }));

  return (
    <div className="space-y-6">
      <PageHeader title="New Payment" />

      {orders.length === 0 ? (
        <div className="rounded-lg border border-amber-200 bg-amber-50 p-5 text-sm text-amber-900">
          Create an order before recording a payment.{" "}
          <Link className="font-semibold underline" href="/orders/new">
            Create order
          </Link>
        </div>
      ) : (
        <form
          action={createPayment}
          className="space-y-6 rounded-lg border border-slate-200 bg-white p-6 shadow-sm"
        >
          <div className="grid gap-5 md:grid-cols-2">
            <SelectField
              label="Order"
              name="orderId"
              options={orderOptions}
              required
            />
            <TextField
              defaultValue="0"
              label="Amount"
              min={0}
              name="amount"
              required
              step="0.01"
              type="number"
            />
            <SelectField
              defaultValue="CASH"
              label="Method"
              name="method"
              options={PAYMENT_METHOD_OPTIONS}
              required
            />
            <SelectField
              defaultValue="PAID"
              label="Status"
              name="status"
              options={PAYMENT_STATUS_OPTIONS}
              required
            />
            <TextField label="Paid date" name="paidAt" type="date" />
            <TextField label="Reference" name="reference" />
          </div>
          <TextAreaField label="Notes" name="notes" rows={4} />
          <FormActions cancelHref="/payments" submitLabel="Create payment" />
        </form>
      )}
    </div>
  );
}
