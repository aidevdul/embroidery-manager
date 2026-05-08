import Link from "next/link";
import { notFound } from "next/navigation";
import { deleteJobFile, uploadJobFile } from "@/app/actions";
import { DeleteButton } from "@/app/components/DeleteButton";
import { PageHeader } from "@/app/components/PageHeader";
import { StatusBadge } from "@/app/components/StatusBadge";
import { formatDate } from "@/app/lib/format";
import { prisma } from "@/app/lib/prisma";

export const dynamic = "force-dynamic";

const acceptedFileTypes =
  ".dst,.emb,.pes,.pdf,.png,.jpg,.jpeg,application/pdf,image/png,image/jpeg";

type JobFile = NonNullable<Awaited<ReturnType<typeof getJob>>>["files"][number];

async function getJob(id: string) {
  return prisma.job.findUnique({
    where: { id },
    include: {
      files: { orderBy: { createdAt: "desc" } },
      machine: true,
      order: {
        include: {
          customer: true,
        },
      },
    },
  });
}

function fileExtension(fileName: string) {
  const extension = fileName.split(".").pop();
  return extension ? extension.toUpperCase() : "FILE";
}

function formatFileSize(bytes: number) {
  if (bytes < 1024) {
    return `${bytes} B`;
  }

  if (bytes < 1024 * 1024) {
    return `${(bytes / 1024).toFixed(1)} KB`;
  }

  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

function isImageFile(file: JobFile) {
  return (
    file.mimeType.startsWith("image/") ||
    /\.(png|jpe?g)$/i.test(file.originalName)
  );
}

function isPdfFile(file: JobFile) {
  return file.mimeType === "application/pdf" || /\.pdf$/i.test(file.originalName);
}

export default async function JobDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const job = await getJob(id);

  if (!job) {
    notFound();
  }

  return (
    <div className="space-y-6">
      <div className="flex">
        <Link
          href="/jobs"
          className="text-sm font-medium text-slate-600 transition hover:text-slate-950"
        >
          Back to workflow
        </Link>
      </div>

      <PageHeader
        title={job.name}
        description={`${job.order.orderNumber} - ${job.order.customer.name} - ${job.order.title}`}
        actionHref={`/jobs/${job.id}/edit`}
        actionLabel="Edit job"
      />

      <div className="grid gap-6 lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)]">
        <section className="space-y-6">
          <div className="rounded-lg border border-slate-200 bg-white p-6 shadow-sm">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="text-base font-semibold text-slate-950">
                  Job Details
                </h2>
                <p className="mt-1 text-sm text-slate-500">
                  Production context for uploaded art and stitch files.
                </p>
              </div>
              <StatusBadge value={job.status} />
            </div>

            <dl className="mt-6 space-y-4 text-sm">
              <InfoRow label="Customer" value={job.order.customer.name} />
              <InfoRow label="Order" value={job.order.orderNumber} />
              <InfoRow label="Due date" value={formatDate(job.order.dueDate)} />
              <InfoRow label="Machine" value={job.machine?.name ?? "Unassigned"} />
              <InfoRow label="Garment" value={job.garmentType ?? "Not set"} />
              <InfoRow label="Design" value={job.designName ?? "Not set"} />
              <InfoRow label="Quantity" value={job.quantity.toString()} />
              <InfoRow
                label="Stitches"
                value={job.stitchCount?.toLocaleString() ?? "Not set"}
              />
              <InfoRow
                label="Thread colors"
                value={job.threadColors ?? "Not set"}
              />
            </dl>
          </div>

          <form
            action={uploadJobFile.bind(null, job.id)}
            className="rounded-lg border border-slate-200 bg-white p-6 shadow-sm"
            encType="multipart/form-data"
          >
            <h2 className="text-base font-semibold text-slate-950">
              Upload Job File
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              Accepted formats: DST, EMB, PES, PDF, PNG, JPG.
            </p>

            <label className="mt-5 block text-sm font-medium text-slate-700">
              File
              <input
                accept={acceptedFileTypes}
                className="mt-2 w-full rounded-md border border-dashed border-slate-300 bg-slate-50 px-3 py-3 text-sm text-slate-700 file:mr-4 file:rounded-md file:border-0 file:bg-emerald-700 file:px-3 file:py-2 file:text-sm file:font-semibold file:text-white hover:file:bg-emerald-800"
                name="file"
                required
                type="file"
              />
            </label>

            <button
              type="submit"
              className="mt-5 inline-flex items-center justify-center rounded-md bg-emerald-700 px-4 py-2 text-sm font-semibold text-white transition hover:bg-emerald-800"
            >
              Upload file
            </button>
          </form>
        </section>

        <section className="rounded-lg border border-slate-200 bg-white p-6 shadow-sm">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <h2 className="text-base font-semibold text-slate-950">
                Uploaded Files
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                {job.files.length} file{job.files.length === 1 ? "" : "s"} for
                this job.
              </p>
            </div>
          </div>

          <div className="mt-6 grid gap-4">
            {job.files.map((file) => (
              <FileCard key={file.id} file={file} />
            ))}

            {job.files.length === 0 ? (
              <div className="rounded-lg border border-dashed border-slate-300 bg-slate-50 px-6 py-12 text-center text-sm text-slate-500">
                No files uploaded for this job yet.
              </div>
            ) : null}
          </div>
        </section>
      </div>
    </div>
  );
}

function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-3 last:border-b-0 last:pb-0">
      <dt className="text-slate-500">{label}</dt>
      <dd className="max-w-[14rem] text-right font-medium text-slate-900">
        {value}
      </dd>
    </div>
  );
}

function FileCard({ file }: { file: JobFile }) {
  const canPreviewImage = isImageFile(file);
  const canPreviewPdf = isPdfFile(file);

  return (
    <article className="overflow-hidden rounded-lg border border-slate-200 bg-white">
      {canPreviewImage ? (
        <div className="flex h-56 items-center justify-center bg-slate-100">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            alt={file.originalName}
            className="h-full w-full object-contain"
            src={file.path}
          />
        </div>
      ) : null}

      {!canPreviewImage && canPreviewPdf ? (
        <iframe
          className="h-64 w-full bg-slate-100"
          src={file.path}
          title={file.originalName}
        />
      ) : null}

      {!canPreviewImage && !canPreviewPdf ? (
        <div className="flex h-40 items-center justify-center bg-slate-100">
          <span className="rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-bold tracking-wide text-slate-700">
            {fileExtension(file.originalName)}
          </span>
        </div>
      ) : null}

      <div className="space-y-4 p-4">
        <div>
          <h3 className="break-words text-sm font-semibold text-slate-950">
            {file.originalName}
          </h3>
          <p className="mt-1 text-xs text-slate-500">
            {fileExtension(file.originalName)} - {formatFileSize(file.size)} -
            uploaded {formatDate(file.createdAt)}
          </p>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-4">
          <a
            className="rounded-md border border-slate-300 px-3 py-1.5 text-sm font-medium text-slate-700 transition hover:bg-slate-100"
            download={file.originalName}
            href={`${file.path}?download=1`}
          >
            Download
          </a>
          <DeleteButton
            action={deleteJobFile.bind(null, file.id)}
            label="Delete file"
          />
        </div>
      </div>
    </article>
  );
}
