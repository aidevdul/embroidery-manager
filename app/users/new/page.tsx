import Link from "next/link";
import { createUser } from "@/app/actions";
import { PageHeader } from "@/app/components/PageHeader";
import { requirePermission } from "@/app/lib/auth";
import { UserForm } from "@/app/users/UserForm";

export const dynamic = "force-dynamic";

export default async function NewUserPage() {
  await requirePermission("manageUsers");

  return (
    <div className="space-y-6">
      <PageHeader
        description="Create an employee account and assign the correct access role."
        title="New User"
      />

      <UserForm action={createUser} mode="create" />

      <Link
        className="inline-flex items-center justify-center rounded-md border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-100"
        href="/users"
      >
        Back to users
      </Link>
    </div>
  );
}
