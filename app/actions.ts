"use server";

import { randomUUID } from "node:crypto";
import { unlink } from "node:fs/promises";
import { extname, join } from "node:path";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import {
  clearSessionCookie,
  getCurrentUser,
  requirePermission,
  setSessionCookie,
} from "@/app/lib/auth";
import { logActivity } from "@/app/lib/activity";
import { prisma } from "@/app/lib/prisma";
import {
  INVENTORY_MOVEMENT_TYPE_OPTIONS,
  JOB_STATUS_OPTIONS,
  MACHINE_STATUS_OPTIONS,
  ORDER_STATUS_OPTIONS,
  PAYMENT_METHOD_OPTIONS,
  PAYMENT_STATUS_OPTIONS,
} from "@/app/lib/options";
import { hashPassword, verifyPassword } from "@/app/lib/password";
import { USER_ROLES } from "@/app/lib/permissions";
import {
  deleteFileFromStorage,
  isSupabaseJobFilePath,
  uploadFileToStorage,
} from "@/app/lib/storage";

const dashboardPaths = [
  "/",
  "/customers",
  "/orders",
  "/jobs",
  "/machines",
  "/inventory",
  "/payments",
  "/reports",
  "/admin/activity",
  "/users",
];

const allowedJobFileExtensions = new Set([
  ".dst",
  ".emb",
  ".pes",
  ".pdf",
  ".png",
  ".jpg",
  ".jpeg",
]);

function refreshApp() {
  for (const path of dashboardPaths) {
    revalidatePath(path);
  }
}

function refreshJob(jobId: string) {
  refreshApp();
  revalidatePath(`/jobs/${jobId}`);
}

function textValue(formData: FormData, key: string) {
  const value = formData.get(key);

  if (typeof value !== "string") {
    return null;
  }

  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function requiredText(formData: FormData, key: string) {
  const value = textValue(formData, key);

  if (!value) {
    throw new Error(`${key} is required`);
  }

  return value;
}

function intValue(formData: FormData, key: string, fallback = 0) {
  const value = textValue(formData, key);

  if (!value) {
    return fallback;
  }

  const parsed = Number.parseInt(value, 10);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function decimalValue(formData: FormData, key: string, fallback = "0") {
  const value = textValue(formData, key);

  if (!value) {
    return fallback;
  }

  return Number.isFinite(Number(value)) ? value : fallback;
}

function dateValue(formData: FormData, key: string) {
  const value = textValue(formData, key);

  if (!value) {
    return null;
  }

  const date = new Date(`${value}T00:00:00`);
  return Number.isNaN(date.getTime()) ? null : date;
}

function enumValue<T extends readonly string[]>(
  formData: FormData,
  key: string,
  options: T,
  fallback: T[number],
): T[number] {
  const value = textValue(formData, key);
  return value && (options as readonly string[]).includes(value)
    ? (value as T[number])
    : fallback;
}

async function assertMachineCanReceiveJob(
  machineId: string | null,
  existingJobId?: string,
) {
  if (!machineId) {
    return;
  }

  if (existingJobId) {
    const existingJob = await prisma.job.findUnique({
      where: { id: existingJobId },
      select: { machineId: true },
    });

    if (existingJob?.machineId === machineId) {
      return;
    }
  }

  const machine = await prisma.machine.findUnique({
    where: { id: machineId },
    select: { name: true, status: true },
  });

  if (machine?.status === "MAINTENANCE") {
    throw new Error(`${machine.name} is in maintenance mode.`);
  }
}

function safeStoredName(originalName: string) {
  const extension = extname(originalName).toLowerCase();
  const baseName = originalName
    .slice(0, originalName.length - extension.length)
    .replace(/[^a-zA-Z0-9._-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);

  return `${Date.now()}-${randomUUID()}-${baseName || "job-file"}${extension}`;
}

function storageObjectPathFromStoredName(jobId: string, storedName: string) {
  return `jobs/${jobId}/${storedName}`;
}

function safeRedirectPath(value: string | null) {
  if (!value || !value.startsWith("/") || value.startsWith("//")) {
    return "/";
  }

  return value.startsWith("/login") ? "/" : value;
}

function redirectToInvalidLogin(nextPath: string): never {
  redirect(`/login?error=invalid&next=${encodeURIComponent(nextPath)}`);
}

export type UserActionState = {
  error?: string;
  success?: string;
};

function userActionError(message: string): UserActionState {
  return { error: message };
}

function passwordValue(formData: FormData, required = true) {
  const password = textValue(formData, "password");

  if (!password) {
    return required ? null : undefined;
  }

  if (password.length < 8) {
    return null;
  }

  return password;
}

function roleValue(formData: FormData) {
  return enumValue(formData, "role", USER_ROLES, "VIEWER");
}

function isActiveValue(formData: FormData) {
  return formData.get("isActive") === "on";
}

function isUniqueConstraintError(error: unknown) {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    error.code === "P2002"
  );
}

async function ownerAccountCount(exceptUserId?: string) {
  return prisma.user.count({
    where: {
      id: exceptUserId ? { not: exceptUserId } : undefined,
      role: "OWNER",
    },
  });
}

async function activeOwnerCount(exceptUserId?: string) {
  return prisma.user.count({
    where: {
      id: exceptUserId ? { not: exceptUserId } : undefined,
      isActive: true,
      role: "OWNER",
    },
  });
}

function normalizeEmail(value: string | null) {
  return value?.toLowerCase() ?? null;
}

function isValidEmail(value: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

export async function login(formData: FormData) {
  const email = textValue(formData, "email")?.toLowerCase();
  const password = textValue(formData, "password");
  const nextPath = safeRedirectPath(textValue(formData, "next"));

  if (!email || !password) {
    redirectToInvalidLogin(nextPath);
  }

  const user = await prisma.user.findUnique({
    select: {
      email: true,
      id: true,
      isActive: true,
      name: true,
      passwordHash: true,
      role: true,
    },
    where: { email },
  });

  if (!user?.isActive) {
    redirectToInvalidLogin(nextPath);
  }

  if (!verifyPassword(password, user.passwordHash)) {
    redirectToInvalidLogin(nextPath);
  }

  await logActivity({
    action: "LOGIN",
    recordId: user.id,
    recordLabel: "Signed in",
    recordType: "Session",
    user,
  });
  await setSessionCookie(user);
  redirect(nextPath);
}

export async function logout() {
  const user = await getCurrentUser();

  if (user) {
    await logActivity({
      action: "LOGOUT",
      recordId: user.id,
      recordLabel: "Signed out",
      recordType: "Session",
      user,
    });
  }

  await clearSessionCookie();
  redirect("/login");
}

export async function createUser(
  _state: UserActionState,
  formData: FormData,
): Promise<UserActionState> {
  void _state;
  const actor = await requirePermission("manageUsers");

  const name = textValue(formData, "name");
  const email = normalizeEmail(textValue(formData, "email"));
  const password = passwordValue(formData);
  const role = roleValue(formData);
  const isActive = isActiveValue(formData);

  if (!name) {
    return userActionError("Full name is required.");
  }

  if (!email || !isValidEmail(email)) {
    return userActionError("Enter a valid email address.");
  }

  if (!password) {
    return userActionError("Password must be at least 8 characters.");
  }

  let createdUser: { email: string; id: string; name: string };

  try {
    createdUser = await prisma.user.create({
      data: {
        email,
        isActive,
        name,
        passwordHash: hashPassword(password),
        role,
      },
      select: {
        email: true,
        id: true,
        name: true,
      },
    });
  } catch (error) {
    if (isUniqueConstraintError(error)) {
      return userActionError("A user with this email already exists.");
    }

    return userActionError("Could not create the user. Please try again.");
  }

  await logActivity({
    action: "USER_CREATED",
    recordId: createdUser.id,
    recordLabel: `${createdUser.name} (${createdUser.email})`,
    recordType: "User",
    user: actor,
  });

  refreshApp();
  redirect("/users");
}

export async function updateUser(
  id: string,
  _state: UserActionState,
  formData: FormData,
): Promise<UserActionState> {
  void _state;
  await requirePermission("manageUsers");

  const name = textValue(formData, "name");
  const email = normalizeEmail(textValue(formData, "email"));
  const role = roleValue(formData);
  const isActive = isActiveValue(formData);

  if (!name) {
    return userActionError("Full name is required.");
  }

  if (!email || !isValidEmail(email)) {
    return userActionError("Enter a valid email address.");
  }

  const existingUser = await prisma.user.findUnique({
    select: { isActive: true, role: true },
    where: { id },
  });

  if (!existingUser) {
    return userActionError("User not found.");
  }

  if (
    existingUser.isActive &&
    existingUser.role === "OWNER" &&
    !isActive &&
    (await activeOwnerCount(id)) === 0
  ) {
    return userActionError("At least one active OWNER account is required.");
  }

  if (
    existingUser.role === "OWNER" &&
    role !== "OWNER" &&
    (await ownerAccountCount(id)) === 0
  ) {
    return userActionError("At least one OWNER account is required.");
  }

  try {
    await prisma.user.update({
      data: {
        email,
        isActive,
        name,
        role,
      },
      where: { id },
    });
  } catch (error) {
    if (isUniqueConstraintError(error)) {
      return userActionError("A user with this email already exists.");
    }

    return userActionError("Could not update the user. Please try again.");
  }

  refreshApp();
  redirect("/users");
}

export async function resetUserPassword(
  id: string,
  _state: UserActionState,
  formData: FormData,
): Promise<UserActionState> {
  void _state;
  await requirePermission("manageUsers");

  const password = passwordValue(formData);

  if (!password) {
    return userActionError("New password must be at least 8 characters.");
  }

  try {
    await prisma.user.update({
      data: { passwordHash: hashPassword(password) },
      where: { id },
    });
  } catch {
    return userActionError("Could not reset the password. Please try again.");
  }

  revalidatePath("/users");
  revalidatePath(`/users/${id}/edit`);
  return { success: "Password reset successfully." };
}

export async function toggleUserActive(
  id: string,
  _state: UserActionState,
  _formData?: FormData,
): Promise<UserActionState> {
  void _state;
  void _formData;
  await requirePermission("manageUsers");

  const user = await prisma.user.findUnique({
    select: { isActive: true, name: true, role: true },
    where: { id },
  });

  if (!user) {
    return userActionError("User not found.");
  }

  if (
    user.isActive &&
    user.role === "OWNER" &&
    (await activeOwnerCount(id)) === 0
  ) {
    return userActionError("At least one active OWNER account is required.");
  }

  await prisma.user.update({
    data: { isActive: !user.isActive },
    where: { id },
  });

  revalidatePath("/users");
  return {
    success: `${user.name} has been ${user.isActive ? "disabled" : "enabled"}.`,
  };
}

export async function deleteUser(
  id: string,
  _state: UserActionState,
  _formData?: FormData,
): Promise<UserActionState> {
  void _state;
  void _formData;
  const actor = await requirePermission("manageUsers");

  const user = await prisma.user.findUnique({
    select: { email: true, isActive: true, name: true, role: true },
    where: { id },
  });

  if (!user) {
    return userActionError("User not found.");
  }

  if (user.role === "OWNER" && (await ownerAccountCount(id)) === 0) {
    return userActionError("At least one OWNER account is required.");
  }

  await logActivity({
    action: "USER_DELETED",
    recordId: id,
    recordLabel: `${user.name} (${user.email})`,
    recordType: "User",
    user: actor,
  });

  await prisma.user.delete({ where: { id } });
  revalidatePath("/users");
  return { success: `${user.name} was deleted.` };
}

export async function createCustomer(formData: FormData) {
  await requirePermission("manageCustomers");

  await prisma.customer.create({
    data: {
      name: requiredText(formData, "name"),
      email: textValue(formData, "email"),
      phone: textValue(formData, "phone"),
      company: textValue(formData, "company"),
      address: textValue(formData, "address"),
      notes: textValue(formData, "notes"),
    },
  });

  refreshApp();
  redirect("/customers");
}

export async function updateCustomer(id: string, formData: FormData) {
  await requirePermission("manageCustomers");

  await prisma.customer.update({
    where: { id },
    data: {
      name: requiredText(formData, "name"),
      email: textValue(formData, "email"),
      phone: textValue(formData, "phone"),
      company: textValue(formData, "company"),
      address: textValue(formData, "address"),
      notes: textValue(formData, "notes"),
    },
  });

  refreshApp();
  redirect("/customers");
}

export async function deleteCustomer(id: string) {
  await requirePermission("manageCustomers");

  await prisma.customer.delete({ where: { id } });
  refreshApp();
}

export async function createOrder(formData: FormData) {
  const actor = await requirePermission("manageOrders");

  const order = await prisma.order.create({
    data: {
      orderNumber:
        textValue(formData, "orderNumber") ?? `ORD-${Date.now().toString()}`,
      title: requiredText(formData, "title"),
      description: textValue(formData, "description"),
      dueDate: dateValue(formData, "dueDate"),
      status: enumValue(formData, "status", ORDER_STATUS_OPTIONS, "OPEN"),
      totalAmount: decimalValue(formData, "totalAmount"),
      customerId: requiredText(formData, "customerId"),
    },
    include: {
      customer: true,
    },
  });

  await logActivity({
    action: "ORDER_CREATED",
    recordId: order.id,
    recordLabel: `${order.orderNumber} - ${order.customer.name} - ${order.title}`,
    recordType: "Order",
    user: actor,
  });

  refreshApp();
  redirect("/orders");
}

export async function updateOrder(id: string, formData: FormData) {
  await requirePermission("manageOrders");

  await prisma.order.update({
    where: { id },
    data: {
      orderNumber: requiredText(formData, "orderNumber"),
      title: requiredText(formData, "title"),
      description: textValue(formData, "description"),
      dueDate: dateValue(formData, "dueDate"),
      status: enumValue(formData, "status", ORDER_STATUS_OPTIONS, "OPEN"),
      totalAmount: decimalValue(formData, "totalAmount"),
      customerId: requiredText(formData, "customerId"),
    },
  });

  refreshApp();
  redirect("/orders");
}

export async function deleteOrder(id: string) {
  await requirePermission("manageOrders");

  await prisma.order.delete({ where: { id } });
  refreshApp();
}

export async function createJob(formData: FormData) {
  await requirePermission("manageJobs");

  const machineId = textValue(formData, "machineId");

  await assertMachineCanReceiveJob(machineId);

  await prisma.job.create({
    data: {
      name: requiredText(formData, "name"),
      garmentType: textValue(formData, "garmentType"),
      designName: textValue(formData, "designName"),
      quantity: intValue(formData, "quantity", 1),
      stitchCount: textValue(formData, "stitchCount")
        ? intValue(formData, "stitchCount")
        : null,
      threadColors: textValue(formData, "threadColors"),
      status: enumValue(formData, "status", JOB_STATUS_OPTIONS, "NEW"),
      notes: textValue(formData, "notes"),
      startedAt: dateValue(formData, "startedAt"),
      completedAt: dateValue(formData, "completedAt"),
      orderId: requiredText(formData, "orderId"),
      machineId,
    },
  });

  refreshApp();
  redirect("/jobs");
}

export async function updateJob(id: string, formData: FormData) {
  const actor = await requirePermission("manageJobs");

  const machineId = textValue(formData, "machineId");
  const nextStatus = enumValue(formData, "status", JOB_STATUS_OPTIONS, "NEW");

  await assertMachineCanReceiveJob(machineId, id);

  const existingJob = await prisma.job.findUnique({
    select: { name: true, status: true },
    where: { id },
  });

  const job = await prisma.job.update({
    where: { id },
    data: {
      name: requiredText(formData, "name"),
      garmentType: textValue(formData, "garmentType"),
      designName: textValue(formData, "designName"),
      quantity: intValue(formData, "quantity", 1),
      stitchCount: textValue(formData, "stitchCount")
        ? intValue(formData, "stitchCount")
        : null,
      threadColors: textValue(formData, "threadColors"),
      status: nextStatus,
      notes: textValue(formData, "notes"),
      startedAt: dateValue(formData, "startedAt"),
      completedAt: dateValue(formData, "completedAt"),
      orderId: requiredText(formData, "orderId"),
      machineId,
    },
  });

  if (existingJob && existingJob.status !== nextStatus) {
    await logActivity({
      action: "JOB_STATUS_CHANGED",
      recordId: job.id,
      recordLabel: `${job.name}: ${existingJob.status} to ${nextStatus}`,
      recordType: "Job",
      user: actor,
    });
  }

  refreshApp();
  redirect("/jobs");
}

export async function deleteJob(id: string) {
  await requirePermission("manageJobs");

  await prisma.job.delete({ where: { id } });
  refreshApp();
}

export async function uploadJobFile(jobId: string, formData: FormData) {
  await requirePermission("manageJobs");

  const uploadedFile = formData.get("file");

  if (!(uploadedFile instanceof File) || uploadedFile.size === 0) {
    throw new Error("Choose a file to upload.");
  }

  const extension = extname(uploadedFile.name).toLowerCase();

  if (!allowedJobFileExtensions.has(extension)) {
    throw new Error("Supported job files are DST, EMB, PES, PDF, PNG, and JPG.");
  }

  const job = await prisma.job.findUnique({
    where: { id: jobId },
    select: { id: true },
  });

  if (!job) {
    throw new Error("Job not found.");
  }

  const storedName = safeStoredName(uploadedFile.name);
  const objectPath = storageObjectPathFromStoredName(jobId, storedName);
  const fileId = randomUUID();
  const fileUrl = `/jobs/${jobId}/files/${fileId}`;

  let uploadedToStorage = false;

  try {
    await uploadFileToStorage(uploadedFile, objectPath);
    uploadedToStorage = true;

    await prisma.jobFile.create({
      data: {
        id: fileId,
        jobId,
        originalName: uploadedFile.name,
        storedName: objectPath,
        mimeType: uploadedFile.type || "application/octet-stream",
        size: uploadedFile.size,
        path: fileUrl,
      },
    });
  } catch (error) {
    if (uploadedToStorage) {
      await deleteFileFromStorage(objectPath).catch(() => {});
    }

    throw error;
  }

  refreshJob(jobId);
}

export async function deleteJobFile(id: string) {
  await requirePermission("manageJobs");

  const jobFile = await prisma.jobFile.findUnique({ where: { id } });

  if (!jobFile) {
    return;
  }

  if (isSupabaseJobFilePath(jobFile.storedName)) {
    await deleteFileFromStorage(jobFile.storedName);
  } else {
    const relativePath = jobFile.path.replace(/^\/+/, "");

    if (relativePath.startsWith("uploads/jobs/")) {
      await unlink(join(process.cwd(), "public", relativePath)).catch(() => {});
    }
  }

  await prisma.jobFile.delete({ where: { id } });

  refreshJob(jobFile.jobId);
}

export async function updateJobStatus(
  id: string,
  status: (typeof JOB_STATUS_OPTIONS)[number],
) {
  const actor = await requirePermission("updateJobStatus");

  const nextStatus = JOB_STATUS_OPTIONS.includes(status) ? status : "NEW";
  const job = await prisma.job.findUnique({
    select: { name: true, status: true },
    where: { id },
  });

  if (!job) {
    return;
  }

  await prisma.job.update({
    where: { id },
    data: { status: nextStatus },
  });

  if (job.status !== nextStatus) {
    await logActivity({
      action: "JOB_STATUS_CHANGED",
      recordId: id,
      recordLabel: `${job.name}: ${job.status} to ${nextStatus}`,
      recordType: "Job",
      user: actor,
    });
  }

  refreshApp();
}

const machineJobStatuses = [
  "RUNNING",
  "QUEUED",
  "MATERIAL_READY",
  "APPROVAL",
  "DIGITIZING",
  "ARTWORK",
  "NEW",
  "PACKED",
] as const;

async function findMachineJob(
  machineId: string,
  statuses: readonly (typeof JOB_STATUS_OPTIONS)[number][],
) {
  return prisma.job.findFirst({
    where: {
      machineId,
      status: { in: [...statuses] },
    },
    orderBy: [{ order: { dueDate: "asc" } }, { updatedAt: "asc" }],
  });
}

export async function startMachineJob(machineId: string) {
  const actor = await requirePermission("updateMachineStatus");

  const machine = await prisma.machine.findUnique({
    where: { id: machineId },
    select: { name: true, status: true },
  });

  if (!machine || machine.status === "MAINTENANCE") {
    return;
  }

  const job =
    (await findMachineJob(machineId, ["RUNNING"])) ??
    (await findMachineJob(machineId, machineJobStatuses));

  if (!job) {
    return;
  }

  await prisma.$transaction([
    prisma.job.update({
      where: { id: job.id },
      data: {
        status: "RUNNING",
        startedAt: job.startedAt ?? new Date(),
        completedAt: null,
      },
    }),
    prisma.machine.update({
      where: { id: machineId },
      data: { status: "RUNNING" },
    }),
  ]);

  if (job.status !== "RUNNING") {
    await logActivity({
      action: "JOB_STATUS_CHANGED",
      recordId: job.id,
      recordLabel: `${job.name}: ${job.status} to RUNNING`,
      recordType: "Job",
      user: actor,
    });
  }

  if (machine.status !== "RUNNING") {
    await logActivity({
      action: "MACHINE_STATUS_CHANGED",
      recordId: machineId,
      recordLabel: `${machine.name}: ${machine.status} to RUNNING`,
      recordType: "Machine",
      user: actor,
    });
  }

  refreshApp();
}

export async function pauseMachineJob(machineId: string) {
  const actor = await requirePermission("updateMachineStatus");

  const job = await findMachineJob(machineId, ["RUNNING"]);

  if (!job) {
    return;
  }

  const machine = await prisma.machine.findUnique({
    where: { id: machineId },
    select: { name: true, status: true },
  });

  await prisma.$transaction([
    prisma.job.update({
      where: { id: job.id },
      data: { status: "QUEUED" },
    }),
    prisma.machine.update({
      where: { id: machineId },
      data: { status: "AVAILABLE" },
    }),
  ]);

  await logActivity({
    action: "JOB_STATUS_CHANGED",
    recordId: job.id,
    recordLabel: `${job.name}: ${job.status} to QUEUED`,
    recordType: "Job",
    user: actor,
  });

  if (machine && machine.status !== "AVAILABLE") {
    await logActivity({
      action: "MACHINE_STATUS_CHANGED",
      recordId: machineId,
      recordLabel: `${machine.name}: ${machine.status} to AVAILABLE`,
      recordType: "Machine",
      user: actor,
    });
  }

  refreshApp();
}

export async function resumeMachineJob(machineId: string) {
  const actor = await requirePermission("updateMachineStatus");

  const machine = await prisma.machine.findUnique({
    where: { id: machineId },
    select: { name: true, status: true },
  });

  if (!machine || machine.status === "MAINTENANCE") {
    return;
  }

  const job = await findMachineJob(machineId, ["QUEUED"]);

  if (!job) {
    return;
  }

  await prisma.$transaction([
    prisma.job.update({
      where: { id: job.id },
      data: {
        status: "RUNNING",
        startedAt: job.startedAt ?? new Date(),
        completedAt: null,
      },
    }),
    prisma.machine.update({
      where: { id: machineId },
      data: { status: "RUNNING" },
    }),
  ]);

  await logActivity({
    action: "JOB_STATUS_CHANGED",
    recordId: job.id,
    recordLabel: `${job.name}: ${job.status} to RUNNING`,
    recordType: "Job",
    user: actor,
  });

  if (machine.status !== "RUNNING") {
    await logActivity({
      action: "MACHINE_STATUS_CHANGED",
      recordId: machineId,
      recordLabel: `${machine.name}: ${machine.status} to RUNNING`,
      recordType: "Machine",
      user: actor,
    });
  }

  refreshApp();
}

export async function completeMachineJob(machineId: string) {
  const actor = await requirePermission("updateMachineStatus");

  const job =
    (await findMachineJob(machineId, ["RUNNING"])) ??
    (await findMachineJob(machineId, machineJobStatuses));

  if (!job) {
    return;
  }

  const machine = await prisma.machine.findUnique({
    where: { id: machineId },
    select: { name: true, status: true },
  });

  await prisma.$transaction([
    prisma.job.update({
      where: { id: job.id },
      data: {
        status: "QC",
        completedAt: new Date(),
      },
    }),
    prisma.machine.update({
      where: { id: machineId },
      data: { status: "AVAILABLE" },
    }),
  ]);

  if (job.status !== "QC") {
    await logActivity({
      action: "JOB_STATUS_CHANGED",
      recordId: job.id,
      recordLabel: `${job.name}: ${job.status} to QC`,
      recordType: "Job",
      user: actor,
    });
  }

  if (machine && machine.status !== "AVAILABLE") {
    await logActivity({
      action: "MACHINE_STATUS_CHANGED",
      recordId: machineId,
      recordLabel: `${machine.name}: ${machine.status} to AVAILABLE`,
      recordType: "Machine",
      user: actor,
    });
  }

  refreshApp();
}

export async function setMachineMaintenanceMode(machineId: string) {
  const actor = await requirePermission("updateMachineStatus");

  const machine = await prisma.machine.findUnique({
    where: { id: machineId },
    select: { name: true, status: true },
  });
  const runningJob = await findMachineJob(machineId, ["RUNNING"]);
  const updates = [];

  if (runningJob) {
    updates.push(
      prisma.job.update({
        where: { id: runningJob.id },
        data: { status: "QUEUED" },
      }),
    );
  }

  updates.push(
    prisma.machine.update({
      where: { id: machineId },
      data: { status: "MAINTENANCE" },
    }),
  );

  await prisma.$transaction(updates);

  if (runningJob) {
    await logActivity({
      action: "JOB_STATUS_CHANGED",
      recordId: runningJob.id,
      recordLabel: `${runningJob.name}: ${runningJob.status} to QUEUED`,
      recordType: "Job",
      user: actor,
    });
  }

  if (machine && machine.status !== "MAINTENANCE") {
    await logActivity({
      action: "MACHINE_STATUS_CHANGED",
      recordId: machineId,
      recordLabel: `${machine.name}: ${machine.status} to MAINTENANCE`,
      recordType: "Machine",
      user: actor,
    });
  }

  refreshApp();
}

export async function exitMachineMaintenanceMode(machineId: string) {
  const actor = await requirePermission("updateMachineStatus");

  const machine = await prisma.machine.findUnique({
    where: { id: machineId },
    select: { name: true, status: true },
  });

  const updatedMachine = await prisma.machine.update({
    where: { id: machineId },
    data: { status: "AVAILABLE" },
  });

  if (machine && machine.status !== "AVAILABLE") {
    await logActivity({
      action: "MACHINE_STATUS_CHANGED",
      recordId: updatedMachine.id,
      recordLabel: `${updatedMachine.name}: ${machine.status} to AVAILABLE`,
      recordType: "Machine",
      user: actor,
    });
  }

  refreshApp();
}

export async function createMachine(formData: FormData) {
  await requirePermission("manageMachines");

  await prisma.machine.create({
    data: {
      number: intValue(formData, "number"),
      name: requiredText(formData, "name"),
      model: textValue(formData, "model"),
      serialNumber: textValue(formData, "serialNumber"),
      status: enumValue(
        formData,
        "status",
        MACHINE_STATUS_OPTIONS,
        "AVAILABLE",
      ),
      notes: textValue(formData, "notes"),
    },
  });

  refreshApp();
  redirect("/machines");
}

export async function updateMachine(id: string, formData: FormData) {
  const actor = await requirePermission("manageMachines");
  const nextStatus = enumValue(
    formData,
    "status",
    MACHINE_STATUS_OPTIONS,
    "AVAILABLE",
  );
  const existingMachine = await prisma.machine.findUnique({
    select: { name: true, status: true },
    where: { id },
  });

  const machine = await prisma.machine.update({
    where: { id },
    data: {
      number: intValue(formData, "number"),
      name: requiredText(formData, "name"),
      model: textValue(formData, "model"),
      serialNumber: textValue(formData, "serialNumber"),
      status: nextStatus,
      notes: textValue(formData, "notes"),
    },
  });

  if (existingMachine && existingMachine.status !== nextStatus) {
    await logActivity({
      action: "MACHINE_STATUS_CHANGED",
      recordId: machine.id,
      recordLabel: `${machine.name}: ${existingMachine.status} to ${nextStatus}`,
      recordType: "Machine",
      user: actor,
    });
  }

  refreshApp();
  redirect("/machines");
}

export async function deleteMachine(id: string) {
  await requirePermission("manageMachines");

  await prisma.machine.delete({ where: { id } });
  refreshApp();
}

export async function createInventoryItem(formData: FormData) {
  const actor = await requirePermission("manageInventory");

  const item = await prisma.inventoryItem.create({
    data: {
      sku: textValue(formData, "sku"),
      name: requiredText(formData, "name"),
      category: requiredText(formData, "category"),
      color: textValue(formData, "color"),
      unit: textValue(formData, "unit") ?? "pcs",
      quantity: intValue(formData, "quantity"),
      reorderLevel: intValue(formData, "reorderLevel"),
      unitCost: decimalValue(formData, "unitCost"),
      supplier: textValue(formData, "supplier"),
      notes: textValue(formData, "notes"),
    },
  });

  await logActivity({
    action: "INVENTORY_CHANGED",
    recordId: item.id,
    recordLabel: `${item.name}: created with ${item.quantity} ${item.unit}`,
    recordType: "Inventory",
    user: actor,
  });

  refreshApp();
  redirect("/inventory");
}

export async function updateInventoryItem(id: string, formData: FormData) {
  const actor = await requirePermission("manageInventory");

  const existingItem = await prisma.inventoryItem.findUnique({
    select: { name: true, quantity: true, unit: true },
    where: { id },
  });

  const item = await prisma.inventoryItem.update({
    where: { id },
    data: {
      sku: textValue(formData, "sku"),
      name: requiredText(formData, "name"),
      category: requiredText(formData, "category"),
      color: textValue(formData, "color"),
      unit: textValue(formData, "unit") ?? "pcs",
      quantity: intValue(formData, "quantity"),
      reorderLevel: intValue(formData, "reorderLevel"),
      unitCost: decimalValue(formData, "unitCost"),
      supplier: textValue(formData, "supplier"),
      notes: textValue(formData, "notes"),
    },
  });

  await logActivity({
    action: "INVENTORY_CHANGED",
    recordId: item.id,
    recordLabel: existingItem
      ? `${item.name}: updated (${existingItem.quantity} ${existingItem.unit} to ${item.quantity} ${item.unit})`
      : `${item.name}: updated`,
    recordType: "Inventory",
    user: actor,
  });

  refreshApp();
  redirect("/inventory");
}

export async function deleteInventoryItem(id: string) {
  const actor = await requirePermission("manageInventory");

  const item = await prisma.inventoryItem.findUnique({
    select: { name: true, quantity: true, unit: true },
    where: { id },
  });

  await prisma.inventoryItem.delete({ where: { id } });

  if (item) {
    await logActivity({
      action: "INVENTORY_CHANGED",
      recordId: id,
      recordLabel: `${item.name}: deleted (${item.quantity} ${item.unit})`,
      recordType: "Inventory",
      user: actor,
    });
  }

  refreshApp();
}

export async function recordInventoryMovement(
  itemId: string,
  type: (typeof INVENTORY_MOVEMENT_TYPE_OPTIONS)[number],
  formData: FormData,
) {
  const actor = await requirePermission("manageInventory");

  const movementType = INVENTORY_MOVEMENT_TYPE_OPTIONS.includes(type)
    ? type
    : "STOCK_IN";
  const requestedQuantity = Math.max(1, intValue(formData, "quantity", 1));
  const note = textValue(formData, "note");
  const item = await prisma.inventoryItem.findUnique({ where: { id: itemId } });

  if (!item) {
    return;
  }

  const signedQuantity =
    movementType === "STOCK_IN" ? requestedQuantity : -requestedQuantity;
  const newQuantity = Math.max(0, item.quantity + signedQuantity);
  const actualQuantity = Math.abs(newQuantity - item.quantity);

  if (actualQuantity === 0) {
    return;
  }

  await prisma.$transaction([
    prisma.inventoryItem.update({
      where: { id: itemId },
      data: { quantity: newQuantity },
    }),
    prisma.inventoryMovement.create({
      data: {
        itemId,
        type: movementType,
        quantity: actualQuantity,
        previousQuantity: item.quantity,
        newQuantity,
        note,
      },
    }),
  ]);

  await logActivity({
    action: "INVENTORY_CHANGED",
    recordId: item.id,
    recordLabel: `${item.name}: ${movementType} ${actualQuantity} ${item.unit} (${item.quantity} to ${newQuantity})`,
    recordType: "Inventory",
    user: actor,
  });

  refreshApp();
}

export async function assignMaterialToJob(
  inventoryItemId: string,
  formData: FormData,
) {
  const actor = await requirePermission("manageInventory");

  const jobId = requiredText(formData, "jobId");
  const quantity = Math.max(1, intValue(formData, "quantity", 1));
  const note = textValue(formData, "note");

  const requirement = await prisma.jobMaterial.upsert({
    where: {
      jobId_inventoryItemId: {
        jobId,
        inventoryItemId,
      },
    },
    update: {
      quantity: { increment: quantity },
      note,
    },
    create: {
      jobId,
      inventoryItemId,
      quantity,
      note,
    },
    include: {
      inventoryItem: true,
      job: true,
    },
  });

  await logActivity({
    action: "INVENTORY_CHANGED",
    recordId: inventoryItemId,
    recordLabel: `${requirement.inventoryItem.name}: assigned ${quantity} ${requirement.inventoryItem.unit} to ${requirement.job.name}`,
    recordType: "Inventory",
    user: actor,
  });

  refreshApp();
}

export async function removeMaterialRequirement(id: string) {
  const actor = await requirePermission("manageInventory");

  const requirement = await prisma.jobMaterial.findUnique({
    include: {
      inventoryItem: true,
      job: true,
    },
    where: { id },
  });

  await prisma.jobMaterial.delete({ where: { id } });

  if (requirement) {
    await logActivity({
      action: "INVENTORY_CHANGED",
      recordId: requirement.inventoryItemId,
      recordLabel: `${requirement.inventoryItem.name}: removed from ${requirement.job.name}`,
      recordType: "Inventory",
      user: actor,
    });
  }

  refreshApp();
}

export async function createPayment(formData: FormData) {
  await requirePermission("managePayments");

  await prisma.payment.create({
    data: {
      amount: decimalValue(formData, "amount"),
      method: enumValue(formData, "method", PAYMENT_METHOD_OPTIONS, "CASH"),
      status: enumValue(formData, "status", PAYMENT_STATUS_OPTIONS, "PAID"),
      paidAt: dateValue(formData, "paidAt"),
      reference: textValue(formData, "reference"),
      notes: textValue(formData, "notes"),
      orderId: requiredText(formData, "orderId"),
    },
  });

  refreshApp();
  redirect("/payments");
}

export async function updatePayment(id: string, formData: FormData) {
  await requirePermission("managePayments");

  await prisma.payment.update({
    where: { id },
    data: {
      amount: decimalValue(formData, "amount"),
      method: enumValue(formData, "method", PAYMENT_METHOD_OPTIONS, "CASH"),
      status: enumValue(formData, "status", PAYMENT_STATUS_OPTIONS, "PAID"),
      paidAt: dateValue(formData, "paidAt"),
      reference: textValue(formData, "reference"),
      notes: textValue(formData, "notes"),
      orderId: requiredText(formData, "orderId"),
    },
  });

  refreshApp();
  redirect("/payments");
}

export async function deletePayment(id: string) {
  await requirePermission("managePayments");

  await prisma.payment.delete({ where: { id } });
  refreshApp();
}
