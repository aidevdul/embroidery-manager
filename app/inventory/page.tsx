import Link from "next/link";
import { deleteInventoryItem } from "@/app/actions";
import { DeleteButton } from "@/app/components/DeleteButton";
import { PageHeader } from "@/app/components/PageHeader";
import { formatCurrency } from "@/app/lib/format";
import { prisma } from "@/app/lib/prisma";

export const dynamic = "force-dynamic";

export default async function InventoryPage() {
  const items = await prisma.inventoryItem.findMany({
    orderBy: [{ category: "asc" }, { name: "asc" }],
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title="Inventory"
        description="Track thread, blanks, stabilizer, backing, and other production supplies."
        actionHref="/inventory/new"
        actionLabel="New item"
      />

      <div className="overflow-hidden rounded-lg border border-slate-200 bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[920px] text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500">
              <tr>
                <th className="px-5 py-3">Item</th>
                <th className="px-5 py-3">Category</th>
                <th className="px-5 py-3">Color</th>
                <th className="px-5 py-3">On hand</th>
                <th className="px-5 py-3">Reorder</th>
                <th className="px-5 py-3">Unit cost</th>
                <th className="px-5 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {items.map((item) => {
                const lowStock = item.quantity <= item.reorderLevel;

                return (
                  <tr key={item.id}>
                    <td className="px-5 py-4">
                      <div className="font-medium text-slate-950">
                        {item.name}
                      </div>
                      <div className="text-slate-600">
                        {item.sku ?? "No SKU"}
                      </div>
                    </td>
                    <td className="px-5 py-4 text-slate-600">
                      {item.category}
                    </td>
                    <td className="px-5 py-4 text-slate-600">
                      {item.color ?? "Not set"}
                    </td>
                    <td className="px-5 py-4">
                      <span
                        className={
                          lowStock
                            ? "font-semibold text-amber-700"
                            : "text-slate-600"
                        }
                      >
                        {item.quantity} {item.unit}
                      </span>
                    </td>
                    <td className="px-5 py-4 text-slate-600">
                      {item.reorderLevel} {item.unit}
                    </td>
                    <td className="px-5 py-4 text-slate-600">
                      {formatCurrency(item.unitCost)}
                    </td>
                    <td className="px-5 py-4">
                      <div className="flex justify-end gap-2">
                        <Link
                          href={`/inventory/${item.id}/edit`}
                          className="rounded-md border border-slate-300 px-3 py-1.5 text-sm font-medium text-slate-700 transition hover:bg-slate-100"
                        >
                          Edit
                        </Link>
                        <DeleteButton
                          action={deleteInventoryItem.bind(null, item.id)}
                        />
                      </div>
                    </td>
                  </tr>
                );
              })}
              {items.length === 0 ? (
                <tr>
                  <td className="px-5 py-8 text-slate-500" colSpan={7}>
                    No inventory items yet.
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
