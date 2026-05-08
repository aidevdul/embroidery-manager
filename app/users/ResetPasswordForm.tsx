"use client";

import { useActionState } from "react";
import type { UserActionState } from "@/app/actions";

type ResetPasswordAction = (
  state: UserActionState,
  formData: FormData,
) => Promise<UserActionState>;

export function ResetPasswordForm({ action }: { action: ResetPasswordAction }) {
  const [state, formAction, pending] = useActionState(action, {});

  return (
    <form
      action={formAction}
      className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm"
    >
      <div>
        <h2 className="font-semibold text-slate-950">Reset password</h2>
        <p className="mt-1 text-sm text-slate-500">
          Set a new temporary password for this employee.
        </p>
      </div>

      <label className="mt-4 block text-sm font-medium text-slate-700">
        New password
        <input
          autoComplete="new-password"
          className="mt-2 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-950 shadow-sm outline-none transition placeholder:text-slate-400 focus:border-emerald-600 focus:ring-2 focus:ring-emerald-100"
          minLength={8}
          name="password"
          required
          type="password"
        />
      </label>

      {state.error ? (
        <div className="mt-5 rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700">
          {state.error}
        </div>
      ) : null}

      {state.success ? (
        <div className="mt-5 rounded-md border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-700">
          {state.success}
        </div>
      ) : null}

      <div className="mt-6 flex justify-end">
        <button
          className="inline-flex items-center justify-center rounded-md border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-100 disabled:cursor-not-allowed disabled:text-slate-400"
          disabled={pending}
          type="submit"
        >
          {pending ? "Resetting..." : "Reset password"}
        </button>
      </div>
    </form>
  );
}
