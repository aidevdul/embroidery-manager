import Link from "next/link";

const navItems = [
  { href: "/", label: "Dashboard" },
  { href: "/customers", label: "Customers" },
  { href: "/orders", label: "Orders" },
  { href: "/jobs", label: "Jobs" },
  { href: "/machines", label: "Machines" },
  { href: "/inventory", label: "Inventory" },
  { href: "/payments", label: "Payments" },
  { href: "/reports", label: "Reports" },
];

export function AppHeader() {
  return (
    <header className="border-b border-slate-200 bg-white">
      <div className="mx-auto flex max-w-7xl flex-col gap-4 px-4 py-4 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
          <Link href="/" className="text-lg font-semibold text-slate-950">
            StitchOps
          </Link>
          <span className="text-sm text-slate-500">
            Embroidery shop management
          </span>
        </div>
        <nav className="flex gap-2 overflow-x-auto pb-1">
          {navItems.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="whitespace-nowrap rounded-md px-3 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-100 hover:text-slate-950"
            >
              {item.label}
            </Link>
          ))}
        </nav>
      </div>
    </header>
  );
}
