import Link from "next/link";
import { deletePayment } from "@/app/actions";
import { DeleteButton } from "@/app/components/DeleteButton";
import { PageHeader } from "@/app/components/PageHeader";
import { StatusBadge } from "@/app/components/StatusBadge";
import { formatCurrency, formatDate } from "@/app/lib/format";
import { labelFromValue } from "@/app/lib/options";
import { prisma } from "@/app/lib/prisma";

export const dynamic = "force-dynamic";

export default async function PaymentsPage() {
  const payments = await prisma.payment.findMany({
    include: {
      order: {
        include: {
          customer: true,
        },
      },
    },
    orderBy: { createdAt: "desc" },
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title="Payments"
        description="Record deposits, balances, refunds, and other order payments."
        actionHref="/payments/new"
        actionLabel="New payment"
      />

      <div className="overflow-hidden rounded-lg border border-slate-200 bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[900px] text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500">
              <tr>
                <th className="px-5 py-3">Order</th>
                <th className="px-5 py-3">Customer</th>
                <th className="px-5 py-3">Amount</th>
                <th className="px-5 py-3">Method</th>
                <th className="px-5 py-3">Paid</th>
                <th className="px-5 py-3">Status</th>
                <th className="px-5 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {payments.map((payment) => (
                <tr key={payment.id}>
                  <td className="px-5 py-4">
                    <div className="font-medium text-slate-950">
                      {payment.order.orderNumber}
                    </div>
                    <div className="text-slate-600">{payment.reference}</div>
                  </td>
                  <td className="px-5 py-4 text-slate-600">
                    {payment.order.customer.name}
                  </td>
                  <td className="px-5 py-4 font-medium text-slate-950">
                    {formatCurrency(payment.amount)}
                  </td>
                  <td className="px-5 py-4 text-slate-600">
                    {labelFromValue(payment.method)}
                  </td>
                  <td className="px-5 py-4 text-slate-600">
                    {formatDate(payment.paidAt)}
                  </td>
                  <td className="px-5 py-4">
                    <StatusBadge value={payment.status} />
                  </td>
                  <td className="px-5 py-4">
                    <div className="flex justify-end gap-2">
                      <Link
                        href={`/payments/${payment.id}/edit`}
                        className="rounded-md border border-slate-300 px-3 py-1.5 text-sm font-medium text-slate-700 transition hover:bg-slate-100"
                      >
                        Edit
                      </Link>
                      <DeleteButton
                        action={deletePayment.bind(null, payment.id)}
                      />
                    </div>
                  </td>
                </tr>
              ))}
              {payments.length === 0 ? (
                <tr>
                  <td className="px-5 py-8 text-slate-500" colSpan={7}>
                    No payments yet.
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
