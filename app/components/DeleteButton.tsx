"use client";

type DeleteButtonProps = {
  action: () => Promise<void>;
  label?: string;
};

export function DeleteButton({
  action,
  label = "Delete",
}: DeleteButtonProps) {
  return (
    <form action={action}>
      <button
        type="submit"
        className="rounded-md border border-red-200 px-3 py-1.5 text-sm font-medium text-red-700 transition hover:bg-red-50"
        onClick={(event) => {
          if (!window.confirm("Delete this record?")) {
            event.preventDefault();
          }
        }}
      >
        {label}
      </button>
    </form>
  );
}
