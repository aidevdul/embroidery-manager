import Link from "next/link";
import { deleteOrder } from "@/app/actions";
import { DeleteButton } from "@/app/components/DeleteButton";
import { PageHeader } from "@/app/components/PageHeader";
import { StatusBadge } from "@/app/components/StatusBadge";
import { formatCurrency, formatDate } from "@/app/lib/format";
import { prisma } from "@/app/lib/prisma";

export const dynamic = "force-dynamic";

export default async function OrdersPage() {
  const orders = await prisma.order.findMany({
    include: {
      customer: true,
      _count: {
        select: { jobs: true, payments: true },
      },
    },
    orderBy: { createdAt: "desc" },
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title="Orders"
        description="Create and track customer orders with linked jobs and payments."
        actionHref="/orders/new"
        actionLabel="New order"
      />

      <div className="overflow-hidden rounded-lg border border-slate-200 bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[900px] text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500">
              <tr>
                <th className="px-5 py-3">Order</th>
                <th className="px-5 py-3">Customer</th>
                <th className="px-5 py-3">Due</th>
                <th className="px-5 py-3">Status</th>
                <th className="px-5 py-3">Total</th>
                <th className="px-5 py-3">Jobs</th>
                <th className="px-5 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {orders.map((order) => (
                <tr key={order.id}>
                  <td className="px-5 py-4">
                    <div className="font-medium text-slate-950">
                      {order.orderNumber}
                    </div>
                    <div className="text-slate-600">{order.title}</div>
                  </td>
                  <td className="px-5 py-4 text-slate-600">
                    {order.customer.name}
                  </td>
                  <td className="px-5 py-4 text-slate-600">
                    {formatDate(order.dueDate)}
                  </td>
                  <td className="px-5 py-4">
                    <StatusBadge value={order.status} />
                  </td>
                  <td className="px-5 py-4 text-slate-600">
                    {formatCurrency(order.totalAmount)}
                  </td>
                  <td className="px-5 py-4 text-slate-600">
                    {order._count.jobs}
                  </td>
                  <td className="px-5 py-4">
                    <div className="flex justify-end gap-2">
                      <Link
                        href={`/orders/${order.id}/edit`}
                        className="rounded-md border border-slate-300 px-3 py-1.5 text-sm font-medium text-slate-700 transition hover:bg-slate-100"
                      >
                        Edit
                      </Link>
                      <DeleteButton action={deleteOrder.bind(null, order.id)} />
                    </div>
                  </td>
                </tr>
              ))}
              {orders.length === 0 ? (
                <tr>
                  <td className="px-5 py-8 text-slate-500" colSpan={7}>
                    No orders yet.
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
