"use client";

import { useActionState } from "react";
import type { UserActionState } from "@/app/actions";
import { USER_ROLES, type UserRole } from "@/app/lib/permissions";

type UserFormAction = (
  state: UserActionState,
  formData: FormData,
) => Promise<UserActionState>;

type UserFormProps = {
  action: UserFormAction;
  mode: "create" | "edit";
  user?: {
    email: string;
    isActive: boolean;
    name: string;
    role: UserRole;
  };
};

const inputClasses =
  "mt-2 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-950 shadow-sm outline-none transition placeholder:text-slate-400 focus:border-emerald-600 focus:ring-2 focus:ring-emerald-100";

export function UserForm({ action, mode, user }: UserFormProps) {
  const [state, formAction, pending] = useActionState(action, {});

  return (
    <form
      action={formAction}
      className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm"
    >
      <div className="grid gap-4 md:grid-cols-2">
        <label className="block text-sm font-medium text-slate-700">
          Full name
          <input
            className={inputClasses}
            defaultValue={user?.name ?? ""}
            name="name"
            required
            type="text"
          />
        </label>
        <label className="block text-sm font-medium text-slate-700">
          Email
          <input
            autoComplete="email"
            className={inputClasses}
            defaultValue={user?.email ?? ""}
            name="email"
            required
            type="email"
          />
        </label>
        {mode === "create" ? (
          <label className="block text-sm font-medium text-slate-700">
            Password
            <input
              autoComplete="new-password"
              className={inputClasses}
              minLength={8}
              name="password"
              required
              type="password"
            />
          </label>
        ) : null}
        <label className="block text-sm font-medium text-slate-700">
          Role
          <select
            className={inputClasses}
            defaultValue={user?.role ?? "VIEWER"}
            name="role"
            required
          >
            {USER_ROLES.map((role) => (
              <option key={role} value={role}>
                {role}
              </option>
            ))}
          </select>
        </label>
        <label className="flex items-center gap-3 rounded-md border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-medium text-slate-700 md:mt-7">
          <input
            className="h-4 w-4 rounded border-slate-300 text-emerald-700 focus:ring-emerald-600"
            defaultChecked={user?.isActive ?? true}
            name="isActive"
            type="checkbox"
          />
          Active account
        </label>
      </div>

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
          className="inline-flex items-center justify-center rounded-md bg-emerald-700 px-4 py-2 text-sm font-semibold text-white transition hover:bg-emerald-800 disabled:cursor-not-allowed disabled:bg-slate-400"
          disabled={pending}
          type="submit"
        >
          {pending
            ? "Saving..."
            : mode === "create"
              ? "Create user"
              : "Save user"}
        </button>
      </div>
    </form>
  );
}
