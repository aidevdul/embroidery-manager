import Link from "next/link";
import { notFound } from "next/navigation";
import { resetUserPassword, updateUser } from "@/app/actions";
import { PageHeader } from "@/app/components/PageHeader";
import { requirePermission } from "@/app/lib/auth";
import { prisma } from "@/app/lib/prisma";
import { ResetPasswordForm } from "@/app/users/ResetPasswordForm";
import { UserForm } from "@/app/users/UserForm";

export const dynamic = "force-dynamic";

export default async function EditUserPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requirePermission("manageUsers");

  const { id } = await params;
  const user = await prisma.user.findUnique({ where: { id } });

  if (!user) {
    notFound();
  }

  return (
    <div className="space-y-6">
      <PageHeader
        description="Update employee access, account status, or reset their password."
        title="Edit User"
      />

      <div className="grid gap-6 xl:grid-cols-[1.2fr_0.8fr]">
        <UserForm
          action={updateUser.bind(null, user.id)}
          mode="edit"
          user={{
            email: user.email,
            isActive: user.isActive,
            name: user.name,
            role: user.role,
          }}
        />
        <ResetPasswordForm action={resetUserPassword.bind(null, user.id)} />
      </div>

      <Link
        className="inline-flex items-center justify-center rounded-md border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-100"
        href="/users"
      >
        Back to users
      </Link>
    </div>
  );
}
