import Link from "next/link";
import { deleteCustomer } from "@/app/actions";
import { DeleteButton } from "@/app/components/DeleteButton";
import { PageHeader } from "@/app/components/PageHeader";
import { prisma } from "@/app/lib/prisma";

export const dynamic = "force-dynamic";

export default async function CustomersPage() {
  const customers = await prisma.customer.findMany({
    include: {
      _count: {
        select: { orders: true },
      },
    },
    orderBy: { createdAt: "desc" },
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title="Customers"
        description="Manage customer contact details and order history."
        actionHref="/customers/new"
        actionLabel="New customer"
      />

      <div className="overflow-hidden rounded-lg border border-slate-200 bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500">
              <tr>
                <th className="px-5 py-3">Customer</th>
                <th className="px-5 py-3">Contact</th>
                <th className="px-5 py-3">Company</th>
                <th className="px-5 py-3">Orders</th>
                <th className="px-5 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {customers.map((customer) => (
                <tr key={customer.id}>
                  <td className="px-5 py-4 font-medium text-slate-950">
                    {customer.name}
                  </td>
                  <td className="px-5 py-4 text-slate-600">
                    <div>{customer.email ?? "No email"}</div>
                    <div>{customer.phone ?? "No phone"}</div>
                  </td>
                  <td className="px-5 py-4 text-slate-600">
                    {customer.company ?? "Independent"}
                  </td>
                  <td className="px-5 py-4 text-slate-600">
                    {customer._count.orders}
                  </td>
                  <td className="px-5 py-4">
                    <div className="flex justify-end gap-2">
                      <Link
                        href={`/customers/${customer.id}/edit`}
                        className="rounded-md border border-slate-300 px-3 py-1.5 text-sm font-medium text-slate-700 transition hover:bg-slate-100"
                      >
                        Edit
                      </Link>
                      <DeleteButton
                        action={deleteCustomer.bind(null, customer.id)}
                      />
                    </div>
                  </td>
                </tr>
              ))}
              {customers.length === 0 ? (
                <tr>
                  <td className="px-5 py-8 text-slate-500" colSpan={5}>
                    No customers yet.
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
