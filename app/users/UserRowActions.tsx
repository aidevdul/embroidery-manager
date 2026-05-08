"use client";

import Link from "next/link";
import { useActionState } from "react";
import type { UserActionState } from "@/app/actions";

type UserMutationAction = (
  state: UserActionState,
  formData: FormData,
) => Promise<UserActionState>;

export function UserRowActions({
  deleteAction,
  editHref,
  isActive,
  name,
  toggleAction,
}: {
  deleteAction: UserMutationAction;
  editHref: string;
  isActive: boolean;
  name: string;
  toggleAction: UserMutationAction;
}) {
  const [deleteState, deleteFormAction, deletePending] = useActionState(
    deleteAction,
    {},
  );
  const [toggleState, toggleFormAction, togglePending] = useActionState(
    toggleAction,
    {},
  );
  const message = deleteState.error ?? toggleState.error;

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap justify-end gap-2">
        <Link
          className="rounded-md border border-slate-300 px-3 py-1.5 text-sm font-medium text-slate-700 transition hover:bg-slate-100"
          href={editHref}
        >
          Edit
        </Link>
        <form action={toggleFormAction}>
          <button
            className="rounded-md border border-slate-300 px-3 py-1.5 text-sm font-medium text-slate-700 transition hover:bg-slate-100 disabled:cursor-not-allowed disabled:text-slate-400"
            disabled={togglePending}
            type="submit"
          >
            {togglePending ? "Saving..." : isActive ? "Disable" : "Enable"}
          </button>
        </form>
        <form action={deleteFormAction}>
          <button
            className="rounded-md border border-red-200 px-3 py-1.5 text-sm font-medium text-red-700 transition hover:bg-red-50 disabled:cursor-not-allowed disabled:text-red-300"
            disabled={deletePending}
            onClick={(event) => {
              if (!window.confirm(`Delete ${name}?`)) {
                event.preventDefault();
              }
            }}
            type="submit"
          >
            {deletePending ? "Deleting..." : "Delete"}
          </button>
        </form>
      </div>
      {message ? (
        <p className="max-w-xs text-right text-sm font-medium text-red-700">
          {message}
        </p>
      ) : null}
    </div>
  );
}
