import { deleteUser, toggleUserActive } from "@/app/actions";
import { PageHeader } from "@/app/components/PageHeader";
import { requirePermission } from "@/app/lib/auth";
import { formatDate } from "@/app/lib/format";
import { prisma } from "@/app/lib/prisma";
import { UserRowActions } from "@/app/users/UserRowActions";

export const dynamic = "force-dynamic";

export default async function UsersPage() {
  await requirePermission("manageUsers");

  const users = await prisma.user.findMany({
    orderBy: [{ role: "asc" }, { name: "asc" }],
  });

  return (
    <div className="space-y-6">
      <PageHeader
        actionHref="/users/new"
        actionLabel="New user"
        description="Manage employee access, roles, account status, and password resets."
        title="Users"
      />

      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <RoleSummary label="Owners" value={countRole(users, "OWNER")} />
        <RoleSummary label="Managers" value={countRole(users, "MANAGER")} />
        <RoleSummary label="Operators" value={countRole(users, "OPERATOR")} />
        <RoleSummary label="Viewers" value={countRole(users, "VIEWER")} />
      </section>

      <div className="overflow-hidden rounded-lg border border-slate-200 bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[920px] text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500">
              <tr>
                <th className="px-5 py-3">User</th>
                <th className="px-5 py-3">Role</th>
                <th className="px-5 py-3">Status</th>
                <th className="px-5 py-3">Created</th>
                <th className="px-5 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {users.map((user) => (
                <tr key={user.id}>
                  <td className="px-5 py-4">
                    <div className="font-medium text-slate-950">
                      {user.name}
                    </div>
                    <div className="text-slate-600">{user.email}</div>
                  </td>
                  <td className="px-5 py-4">
                    <RoleBadge role={user.role} />
                  </td>
                  <td className="px-5 py-4">
                    <span
                      className={`rounded-full px-2.5 py-1 text-xs font-semibold ${
                        user.isActive
                          ? "bg-emerald-50 text-emerald-700"
                          : "bg-slate-100 text-slate-600"
                      }`}
                    >
                      {user.isActive ? "Active" : "Disabled"}
                    </span>
                  </td>
                  <td className="px-5 py-4 text-slate-600">
                    {formatDate(user.createdAt)}
                  </td>
                  <td className="px-5 py-4">
                    <UserRowActions
                      deleteAction={deleteUser.bind(null, user.id)}
                      editHref={`/users/${user.id}/edit`}
                      isActive={user.isActive}
                      name={user.name}
                      toggleAction={toggleUserActive.bind(null, user.id)}
                    />
                  </td>
                </tr>
              ))}
              {users.length === 0 ? (
                <tr>
                  <td className="px-5 py-8 text-slate-500" colSpan={5}>
                    No users yet.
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

function countRole(users: { role: string }[], role: string) {
  return users.filter((user) => user.role === role).length;
}

function RoleSummary({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
      <p className="text-sm font-medium text-slate-500">{label}</p>
      <p className="mt-3 text-3xl font-semibold text-slate-950">{value}</p>
    </div>
  );
}

function RoleBadge({ role }: { role: string }) {
  const classes: Record<string, string> = {
    MANAGER: "bg-blue-50 text-blue-700",
    OPERATOR: "bg-amber-50 text-amber-700",
    OWNER: "bg-emerald-50 text-emerald-700",
    VIEWER: "bg-slate-100 text-slate-600",
  };

  return (
    <span
      className={`rounded-full px-2.5 py-1 text-xs font-semibold ${
        classes[role] ?? classes.VIEWER
      }`}
    >
      {role}
    </span>
  );
}
