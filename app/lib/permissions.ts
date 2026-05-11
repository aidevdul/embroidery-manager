export const USER_ROLES = ["OWNER", "MANAGER", "OPERATOR", "VIEWER"] as const;

export type UserRole = (typeof USER_ROLES)[number];

export type Permission =
  | "manageBackups"
  | "manageCustomers"
  | "manageInventory"
  | "manageJobs"
  | "manageMachines"
  | "manageOrders"
  | "managePayments"
  | "manageUsers"
  | "updateJobStatus"
  | "updateMachineStatus"
  | "viewDashboard"
  | "viewActivityLogs"
  | "viewJobs"
  | "viewMachines"
  | "viewReports";

const permissionsByRole: Record<UserRole, readonly Permission[]> = {
  OWNER: [
    "manageBackups",
    "manageCustomers",
    "manageInventory",
    "manageJobs",
    "manageMachines",
    "manageOrders",
    "managePayments",
    "manageUsers",
    "updateJobStatus",
    "updateMachineStatus",
    "viewDashboard",
    "viewActivityLogs",
    "viewJobs",
    "viewMachines",
    "viewReports",
  ],
  MANAGER: [
    "manageInventory",
    "manageJobs",
    "manageMachines",
    "manageOrders",
    "updateJobStatus",
    "updateMachineStatus",
    "viewDashboard",
    "viewJobs",
    "viewMachines",
    "viewReports",
  ],
  OPERATOR: [
    "updateJobStatus",
    "updateMachineStatus",
    "viewDashboard",
    "viewJobs",
    "viewMachines",
  ],
  VIEWER: ["viewDashboard", "viewReports"],
};

export function isUserRole(value: string | undefined): value is UserRole {
  return USER_ROLES.includes(value as UserRole);
}

export function can(role: UserRole, permission: Permission) {
  return permissionsByRole[role].includes(permission);
}

export function canAccessPath(role: UserRole, pathname: string) {
  if (role === "OWNER") {
    return true;
  }

  if (pathname === "/") {
    return can(role, "viewDashboard");
  }

  if (pathname.startsWith("/reports")) {
    return can(role, "viewReports");
  }

  if (pathname.startsWith("/admin/backups")) {
    return can(role, "manageBackups");
  }

  if (pathname.startsWith("/admin/activity")) {
    return can(role, "viewActivityLogs");
  }

  if (pathname.startsWith("/orders")) {
    return can(role, "manageOrders");
  }

  if (pathname === "/jobs") {
    return can(role, "viewJobs");
  }

  if (pathname.startsWith("/jobs/new") || pathname.includes("/edit")) {
    return can(role, "manageJobs");
  }

  if (pathname.startsWith("/jobs/")) {
    return can(role, "manageJobs");
  }

  if (pathname === "/machines") {
    return can(role, "viewMachines");
  }

  if (pathname.startsWith("/machines/new") || pathname.includes("/edit")) {
    return can(role, "manageMachines");
  }

  if (pathname.startsWith("/inventory")) {
    return can(role, "manageInventory");
  }

  if (pathname.startsWith("/customers")) {
    return can(role, "manageCustomers");
  }

  if (pathname.startsWith("/payments")) {
    return can(role, "managePayments");
  }

  if (pathname.startsWith("/users")) {
    return can(role, "manageUsers");
  }

  return false;
}
