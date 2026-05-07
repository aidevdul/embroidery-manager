"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { prisma } from "@/app/lib/prisma";
import {
  JOB_STATUS_OPTIONS,
  MACHINE_STATUS_OPTIONS,
  ORDER_STATUS_OPTIONS,
  PAYMENT_METHOD_OPTIONS,
  PAYMENT_STATUS_OPTIONS,
} from "@/app/lib/options";

const dashboardPaths = [
  "/",
  "/customers",
  "/orders",
  "/jobs",
  "/machines",
  "/inventory",
  "/payments",
];

function refreshApp() {
  for (const path of dashboardPaths) {
    revalidatePath(path);
  }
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

export async function createCustomer(formData: FormData) {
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
  await prisma.customer.delete({ where: { id } });
  refreshApp();
}

export async function createOrder(formData: FormData) {
  await prisma.order.create({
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
  });

  refreshApp();
  redirect("/orders");
}

export async function updateOrder(id: string, formData: FormData) {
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
  await prisma.order.delete({ where: { id } });
  refreshApp();
}

export async function createJob(formData: FormData) {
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
      machineId: textValue(formData, "machineId"),
    },
  });

  refreshApp();
  redirect("/jobs");
}

export async function updateJob(id: string, formData: FormData) {
  await prisma.job.update({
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
      status: enumValue(formData, "status", JOB_STATUS_OPTIONS, "NEW"),
      notes: textValue(formData, "notes"),
      startedAt: dateValue(formData, "startedAt"),
      completedAt: dateValue(formData, "completedAt"),
      orderId: requiredText(formData, "orderId"),
      machineId: textValue(formData, "machineId"),
    },
  });

  refreshApp();
  redirect("/jobs");
}

export async function deleteJob(id: string) {
  await prisma.job.delete({ where: { id } });
  refreshApp();
}

export async function updateJobStatus(
  id: string,
  status: (typeof JOB_STATUS_OPTIONS)[number],
) {
  const nextStatus = JOB_STATUS_OPTIONS.includes(status) ? status : "NEW";

  await prisma.job.update({
    where: { id },
    data: { status: nextStatus },
  });

  refreshApp();
}

export async function createMachine(formData: FormData) {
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
  await prisma.machine.update({
    where: { id },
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

export async function deleteMachine(id: string) {
  await prisma.machine.delete({ where: { id } });
  refreshApp();
}

export async function createInventoryItem(formData: FormData) {
  await prisma.inventoryItem.create({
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

  refreshApp();
  redirect("/inventory");
}

export async function updateInventoryItem(id: string, formData: FormData) {
  await prisma.inventoryItem.update({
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

  refreshApp();
  redirect("/inventory");
}

export async function deleteInventoryItem(id: string) {
  await prisma.inventoryItem.delete({ where: { id } });
  refreshApp();
}

export async function createPayment(formData: FormData) {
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
  await prisma.payment.delete({ where: { id } });
  refreshApp();
}
