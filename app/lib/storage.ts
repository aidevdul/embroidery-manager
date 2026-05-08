export const JOB_FILE_BUCKET =
  process.env.SUPABASE_STORAGE_BUCKET ?? "embroidery-files";

function getStorageConfig() {
  const supabaseUrl = process.env.SUPABASE_URL?.replace(/\/+$/, "");
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!supabaseUrl || !serviceRoleKey) {
    throw new Error(
      "Supabase Storage is not configured. Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY.",
    );
  }

  return { serviceRoleKey, supabaseUrl };
}

function storageApiUrl(path: string) {
  const { supabaseUrl } = getStorageConfig();
  return `${supabaseUrl}/storage/v1${path}`;
}

function storageHeaders(extraHeaders?: HeadersInit) {
  const { serviceRoleKey } = getStorageConfig();

  return {
    apikey: serviceRoleKey,
    Authorization: `Bearer ${serviceRoleKey}`,
    ...extraHeaders,
  };
}

function encodeObjectPath(objectPath: string) {
  return objectPath.split("/").map(encodeURIComponent).join("/");
}

async function storageError(response: Response) {
  const text = await response.text().catch(() => "");
  return text || `${response.status} ${response.statusText}`;
}

export async function ensureJobFileBucket() {
  const existingBucket = await fetch(storageApiUrl(`/bucket/${JOB_FILE_BUCKET}`), {
    headers: storageHeaders(),
  });

  if (existingBucket.ok) {
    return;
  }

  if (existingBucket.status !== 404) {
    throw new Error(
      `Could not check storage bucket: ${await storageError(existingBucket)}`,
    );
  }

  const createdBucket = await fetch(storageApiUrl("/bucket"), {
    body: JSON.stringify({
      id: JOB_FILE_BUCKET,
      name: JOB_FILE_BUCKET,
      public: false,
    }),
    headers: storageHeaders({
      "Content-Type": "application/json",
    }),
    method: "POST",
  });

  if (!createdBucket.ok && createdBucket.status !== 409) {
    throw new Error(
      `Could not create storage bucket: ${await storageError(createdBucket)}`,
    );
  }
}

export async function uploadFileToStorage(file: File, objectPath: string) {
  await ensureJobFileBucket();

  const response = await fetch(
    storageApiUrl(`/object/${JOB_FILE_BUCKET}/${encodeObjectPath(objectPath)}`),
    {
      body: await file.arrayBuffer(),
      headers: storageHeaders({
        "cache-control": "3600",
        "Content-Type": file.type || "application/octet-stream",
        "x-upsert": "false",
      }),
      method: "POST",
    },
  );

  if (!response.ok) {
    throw new Error(
      `Could not upload file to Supabase Storage: ${await storageError(response)}`,
    );
  }
}

export async function downloadFileFromStorage(objectPath: string) {
  const response = await fetch(
    storageApiUrl(
      `/object/authenticated/${JOB_FILE_BUCKET}/${encodeObjectPath(objectPath)}`,
    ),
    {
      headers: storageHeaders(),
    },
  );

  if (!response.ok) {
    throw new Error(
      `Could not download file from Supabase Storage: ${await storageError(response)}`,
    );
  }

  return response;
}

export async function deleteFileFromStorage(objectPath: string) {
  const response = await fetch(
    storageApiUrl(`/object/${JOB_FILE_BUCKET}/${encodeObjectPath(objectPath)}`),
    {
      headers: storageHeaders(),
      method: "DELETE",
    },
  );

  if (!response.ok && response.status !== 404) {
    throw new Error(
      `Could not delete file from Supabase Storage: ${await storageError(response)}`,
    );
  }
}

export function isSupabaseJobFilePath(value: string) {
  return value.startsWith("jobs/");
}
