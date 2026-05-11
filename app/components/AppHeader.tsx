import Link from "next/link";
import { logout } from "@/app/actions";
import { getCurrentUser } from "@/app/lib/auth";
import { canAccessPath } from "@/app/lib/permissions";

const navItems = [
  { href: "/", label: "Dashboard" },
  { href: "/customers", label: "Customers" },
  { href: "/orders", label: "Orders" },
  { href: "/jobs", label: "Jobs" },
  { href: "/machines", label: "Machines" },
  { href: "/inventory", label: "Inventory" },
  { href: "/payments", label: "Payments" },
  { href: "/reports", label: "Reports" },
  { href: "/admin/activity", label: "Activity" },
  { href: "/admin/backups", label: "Backups" },
  { href: "/users", label: "Users" },
];

export async function AppHeader() {
  const user = await getCurrentUser();
  const visibleNavItems = user
    ? navItems.filter((item) => canAccessPath(user.role, item.href))
    : [];

  return (
    <header className="border-b border-slate-200 bg-white">
      <div className="mx-auto flex max-w-7xl flex-col gap-4 px-4 py-4 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
          <Link href="/" className="text-lg font-semibold text-slate-950">
            StitchOps
          </Link>
          {user ? (
            <div className="flex flex-wrap items-center gap-3 text-sm text-slate-500">
              <span>
                {user.name} - {user.role}
              </span>
              <form action={logout}>
                <button
                  className="font-medium text-emerald-700 transition hover:text-emerald-900"
                  type="submit"
                >
                  Log out
                </button>
              </form>
            </div>
          ) : (
            <span className="text-sm text-slate-500">
              Embroidery shop management
            </span>
          )}
        </div>
        {visibleNavItems.length > 0 ? (
          <nav className="flex gap-2 overflow-x-auto pb-1">
            {visibleNavItems.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="whitespace-nowrap rounded-md px-3 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-100 hover:text-slate-950"
              >
                {item.label}
              </Link>
            ))}
          </nav>
        ) : null}
      </div>
    </header>
  );
}
