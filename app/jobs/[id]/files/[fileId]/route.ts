import { requirePermission } from "@/app/lib/auth";
import { prisma } from "@/app/lib/prisma";
import {
  downloadFileFromStorage,
  isSupabaseJobFilePath,
} from "@/app/lib/storage";

export const dynamic = "force-dynamic";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ fileId: string; id: string }> },
) {
  await requirePermission("manageJobs");

  const { fileId, id } = await params;
  const jobFile = await prisma.jobFile.findFirst({
    where: {
      id: fileId,
      jobId: id,
    },
  });

  if (!jobFile) {
    return new Response("File not found.", { status: 404 });
  }

  if (!isSupabaseJobFilePath(jobFile.storedName)) {
    return Response.redirect(new URL(jobFile.path, request.url));
  }

  try {
    const storageResponse = await downloadFileFromStorage(jobFile.storedName);
    const download = new URL(request.url).searchParams.get("download") === "1";
    const headers = new Headers();

    headers.set(
      "Content-Disposition",
      `${download ? "attachment" : "inline"}; filename="${safeHeaderValue(
        jobFile.originalName,
      )}"; filename*=UTF-8''${encodeURIComponent(jobFile.originalName)}`,
    );
    headers.set("Content-Type", jobFile.mimeType || "application/octet-stream");
    headers.set("Cache-Control", "private, max-age=60");

    const contentLength = storageResponse.headers.get("content-length");

    if (contentLength) {
      headers.set("Content-Length", contentLength);
    }

    return new Response(storageResponse.body, {
      headers,
      status: storageResponse.status,
    });
  } catch {
    return new Response("Could not load file.", { status: 502 });
  }
}

function safeHeaderValue(value: string) {
  return value.replaceAll("\\", "\\\\").replaceAll('"', '\\"');
}
