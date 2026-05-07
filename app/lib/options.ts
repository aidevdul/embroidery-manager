export const JOB_STATUS_OPTIONS = [
  "NEW",
  "ARTWORK",
  "DIGITIZING",
  "APPROVAL",
  "MATERIAL_READY",
  "QUEUED",
  "RUNNING",
  "QC",
  "PACKED",
  "DELIVERED",
  "CANCELLED",
] as const;

export const MACHINE_STATUS_OPTIONS = [
  "AVAILABLE",
  "RUNNING",
  "MAINTENANCE",
  "OFFLINE",
] as const;

export const ORDER_STATUS_OPTIONS = [
  "OPEN",
  "IN_PROGRESS",
  "READY",
  "DELIVERED",
  "CANCELLED",
] as const;

export const PAYMENT_METHOD_OPTIONS = [
  "CASH",
  "CARD",
  "BANK_TRANSFER",
  "CHECK",
  "OTHER",
] as const;

export const PAYMENT_STATUS_OPTIONS = [
  "PENDING",
  "PAID",
  "FAILED",
  "REFUNDED",
] as const;

export const INVENTORY_MOVEMENT_TYPE_OPTIONS = [
  "STOCK_IN",
  "STOCK_OUT",
] as const;

export function labelFromValue(value: string) {
  return value
    .toLowerCase()
    .split("_")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}
