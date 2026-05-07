import { notFound } from "next/navigation";
import { updateInventoryItem } from "@/app/actions";
import {
  FormActions,
  TextAreaField,
  TextField,
} from "@/app/components/FormFields";
import { PageHeader } from "@/app/components/PageHeader";
import { prisma } from "@/app/lib/prisma";

export const dynamic = "force-dynamic";

export default async function EditInventoryItemPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const item = await prisma.inventoryItem.findUnique({ where: { id } });

  if (!item) {
    notFound();
  }

  return (
    <div className="space-y-6">
      <PageHeader title="Edit Inventory Item" />

      <form
        action={updateInventoryItem.bind(null, item.id)}
        className="space-y-6 rounded-lg border border-slate-200 bg-white p-6 shadow-sm"
      >
        <div className="grid gap-5 md:grid-cols-2">
          <TextField
            defaultValue={item.name}
            label="Name"
            name="name"
            required
          />
          <TextField defaultValue={item.sku} label="SKU" name="sku" />
          <TextField
            defaultValue={item.category}
            label="Category"
            name="category"
            required
          />
          <TextField defaultValue={item.color} label="Color" name="color" />
          <TextField defaultValue={item.unit} label="Unit" name="unit" />
          <TextField
            defaultValue={item.quantity}
            label="Quantity"
            min={0}
            name="quantity"
            type="number"
          />
          <TextField
            defaultValue={item.reorderLevel}
            label="Minimum stock"
            min={0}
            name="reorderLevel"
            type="number"
          />
          <TextField
            defaultValue={item.unitCost.toString()}
            label="Unit cost"
            min={0}
            name="unitCost"
            step="0.01"
            type="number"
          />
          <TextField
            defaultValue={item.supplier}
            label="Supplier"
            name="supplier"
          />
        </div>
        <TextAreaField
          defaultValue={item.notes}
          label="Notes"
          name="notes"
          rows={4}
        />
        <FormActions cancelHref="/inventory" submitLabel="Save item" />
      </form>
    </div>
  );
}
