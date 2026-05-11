import { revalidatePath } from "next/cache";
import { prisma } from "@/app/lib/prisma";
import type { SessionUser } from "@/app/lib/session";

export type ActivityAction =
  | "INVENTORY_CHANGED"
  | "JOB_STATUS_CHANGED"
  | "LOGIN"
  | "LOGOUT"
  | "MACHINE_STATUS_CHANGED"
  | "ORDER_CREATED"
  | "USER_CREATED"
  | "USER_DELETED";

export type ActivityRecordType =
  | "Inventory"
  | "Job"
  | "Machine"
  | "Order"
  | "Session"
  | "User";

type ActivityUser = Pick<SessionUser, "email" | "id" | "name">;

type LogActivityInput = {
  action: ActivityAction;
  recordId?: string | null;
  recordLabel: string;
  recordType: ActivityRecordType;
  user?: ActivityUser | null;
};

export async function logActivity({
  action,
  recordId,
  recordLabel,
  recordType,
  user,
}: LogActivityInput) {
  try {
    await prisma.activityLog.create({
      data: {
        action,
        recordId,
        recordLabel,
        recordType,
        userEmail: user?.email,
        userId: user?.id,
        userName: user?.name,
      },
    });

    revalidatePath("/admin/activity");
  } catch (error) {
    console.error("Could not write activity log.", error);
  }
}
