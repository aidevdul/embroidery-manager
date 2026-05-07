import { createInventoryItem } from "@/app/actions";
import {
  FormActions,
  TextAreaField,
  TextField,
} from "@/app/components/FormFields";
import { PageHeader } from "@/app/components/PageHeader";

export default function NewInventoryItemPage() {
  return (
    <div className="space-y-6">
      <PageHeader title="New Inventory Item" />

      <form
        action={createInventoryItem}
        className="space-y-6 rounded-lg border border-slate-200 bg-white p-6 shadow-sm"
      >
        <div className="grid gap-5 md:grid-cols-2">
          <TextField label="Name" name="name" required />
          <TextField label="SKU" name="sku" />
          <TextField label="Category" name="category" required />
          <TextField label="Color" name="color" />
          <TextField defaultValue="pcs" label="Unit" name="unit" />
          <TextField
            defaultValue={0}
            label="Quantity"
            min={0}
            name="quantity"
            type="number"
          />
          <TextField
            defaultValue={0}
            label="Minimum stock"
            min={0}
            name="reorderLevel"
            type="number"
          />
          <TextField
            defaultValue="0"
            label="Unit cost"
            min={0}
            name="unitCost"
            step="0.01"
            type="number"
          />
          <TextField label="Supplier" name="supplier" />
        </div>
        <TextAreaField label="Notes" name="notes" rows={4} />
        <FormActions cancelHref="/inventory" submitLabel="Create item" />
      </form>
    </div>
  );
}
