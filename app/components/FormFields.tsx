import Link from "next/link";
import { labelFromValue } from "@/app/lib/options";

type BaseFieldProps = {
  label: string;
  name: string;
  required?: boolean;
};

type TextFieldProps = BaseFieldProps & {
  defaultValue?: string | number | null;
  min?: number;
  step?: string;
  type?: "text" | "email" | "tel" | "number" | "date";
};

type SelectOption = string | { value: string; label: string };

type SelectFieldProps = BaseFieldProps & {
  defaultValue?: string | null;
  options: readonly SelectOption[];
  placeholder?: string;
};

type TextAreaFieldProps = BaseFieldProps & {
  defaultValue?: string | null;
  rows?: number;
};

const inputClasses =
  "mt-2 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-950 shadow-sm outline-none transition placeholder:text-slate-400 focus:border-emerald-600 focus:ring-2 focus:ring-emerald-100";

export function TextField({
  label,
  name,
  required,
  defaultValue,
  min,
  step,
  type = "text",
}: TextFieldProps) {
  return (
    <label className="block text-sm font-medium text-slate-700">
      {label}
      <input
        className={inputClasses}
        defaultValue={defaultValue ?? ""}
        min={min}
        name={name}
        required={required}
        step={step}
        type={type}
      />
    </label>
  );
}

export function TextAreaField({
  label,
  name,
  required,
  defaultValue,
  rows = 4,
}: TextAreaFieldProps) {
  return (
    <label className="block text-sm font-medium text-slate-700">
      {label}
      <textarea
        className={inputClasses}
        defaultValue={defaultValue ?? ""}
        name={name}
        required={required}
        rows={rows}
      />
    </label>
  );
}

export function SelectField({
  label,
  name,
  required,
  defaultValue,
  options,
  placeholder = "Select one",
}: SelectFieldProps) {
  return (
    <label className="block text-sm font-medium text-slate-700">
      {label}
      <select
        className={inputClasses}
        defaultValue={defaultValue ?? ""}
        name={name}
        required={required}
      >
        <option value="">{placeholder}</option>
        {options.map((option) => {
          const value = typeof option === "string" ? option : option.value;
          const labelText =
            typeof option === "string" ? labelFromValue(option) : option.label;

          return (
            <option key={value} value={value}>
              {labelText}
            </option>
          );
        })}
      </select>
    </label>
  );
}

export function FormActions({
  cancelHref,
  submitLabel,
}: {
  cancelHref: string;
  submitLabel: string;
}) {
  return (
    <div className="flex flex-col-reverse gap-3 border-t border-slate-200 pt-6 sm:flex-row sm:justify-end">
      <Link
        href={cancelHref}
        className="inline-flex items-center justify-center rounded-md border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-100"
      >
        Cancel
      </Link>
      <button
        type="submit"
        className="inline-flex items-center justify-center rounded-md bg-emerald-700 px-4 py-2 text-sm font-semibold text-white transition hover:bg-emerald-800"
      >
        {submitLabel}
      </button>
    </div>
  );
}
