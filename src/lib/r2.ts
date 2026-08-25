import {
  S3Client,
  PutObjectCommand,
  DeleteObjectCommand,
  GetObjectCommand,
  HeadObjectCommand,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";

// Cloudflare R2 (S3-compatible) for customer uploads: avatars + workspace
// project files. Browser PUTs straight to a presigned URL; the app never
// proxies file bytes. Public reads go through R2_PUBLIC_URL.

const ACCOUNT_ID = process.env.R2_ACCOUNT_ID;
const ACCESS_KEY = process.env.R2_ACCESS_KEY_ID;
const SECRET_KEY = process.env.R2_SECRET_ACCESS_KEY;
const BUCKET = process.env.R2_BUCKET;
const PUBLIC_URL = (process.env.R2_PUBLIC_URL ?? "").replace(/\/$/, "");

// SEPARATE private bucket for classroom media. It is intentionally NOT
// public-read: there is NO R2_PUBLIC_URL for it. Classroom objects are only
// ever reached via a short-lived presigned GET minted after an access check.
// Reuses the same account + credentials (same S3 client) as the public bucket.
const CLASSROOM_BUCKET = process.env.R2_CLASSROOM_BUCKET;

export function r2Configured(): boolean {
  return Boolean(ACCOUNT_ID && ACCESS_KEY && SECRET_KEY && BUCKET && PUBLIC_URL);
}

/** True when the PRIVATE classroom bucket is configured (no public URL needed). */
export function classroomStorageConfigured(): boolean {
  return Boolean(ACCOUNT_ID && ACCESS_KEY && SECRET_KEY && CLASSROOM_BUCKET);
}

let client: S3Client | null = null;
function r2(): S3Client {
  if (!client) {
    client = new S3Client({
      region: "auto",
      endpoint: `https://${ACCOUNT_ID}.r2.cloudflarestorage.com`,
      credentials: { accessKeyId: ACCESS_KEY!, secretAccessKey: SECRET_KEY! },
    });
  }
  return client;
}

/** Presigned PUT (5 min) the browser uploads to, plus the public read URL. */
export async function presignUpload(
  key: string,
  contentType: string,
  contentLength?: number,
): Promise<{ uploadUrl: string; publicUrl: string }> {
  const cmd = new PutObjectCommand({
    Bucket: BUCKET,
    Key: key,
    ContentType: contentType,
    ...(contentLength != null ? { ContentLength: contentLength } : {}),
  });
  const uploadUrl = await getSignedUrl(r2(), cmd, { expiresIn: 300 });
  return { uploadUrl, publicUrl: `${PUBLIC_URL}/${key}` };
}

export async function deleteObject(key: string): Promise<void> {
  await r2().send(new DeleteObjectCommand({ Bucket: BUCKET, Key: key }));
}

/**
 * Presigned GET (default 15 min) for private streaming. R2 serves HTTP Range on
 * the real fetch, so the app never proxies media bytes — a 302 to this URL lets
 * the browser range-request video directly from R2.
 */
export async function presignGet(key: string, expiresSeconds = 900): Promise<string> {
  const cmd = new GetObjectCommand({ Bucket: BUCKET, Key: key });
  return getSignedUrl(r2(), cmd, { expiresIn: expiresSeconds });
}

/** Stored-object metadata, or null when the object is missing/unreadable. */
export interface HeadResult {
  contentType?: string;
  contentLength?: number;
}

/** HEAD an object to confirm a direct-to-R2 upload landed with the expected type. */
export async function headObject(key: string): Promise<HeadResult | null> {
  try {
    const res = await r2().send(new HeadObjectCommand({ Bucket: BUCKET, Key: key }));
    return { contentType: res.ContentType, contentLength: res.ContentLength };
  } catch {
    return null;
  }
}

/** Read only the leading bytes needed for server-side file signature checks. */
export async function getObjectPrefix(
  key: string,
  byteCount = 16,
): Promise<Uint8Array | null> {
  if (!Number.isSafeInteger(byteCount) || byteCount <= 0 || byteCount > 64) {
    return null;
  }
  try {
    const res = await r2().send(
      new GetObjectCommand({
        Bucket: BUCKET,
        Key: key,
        Range: `bytes=0-${byteCount - 1}`,
      }),
    );
    return res.Body ? await res.Body.transformToByteArray() : null;
  } catch {
    return null;
  }
}

/** key for a stored public URL, or null if it is not ours. */
export function keyFromPublicUrl(url: string): string | null {
  return url.startsWith(`${PUBLIC_URL}/`) ? url.slice(PUBLIC_URL.length + 1) : null;
}

/** Public read URL for a stored key (inverse of keyFromPublicUrl). */
export function publicUrlForKey(key: string): string {
  return `${PUBLIC_URL}/${key}`;
}

// ───────────────────────────────────────────────────────────────────────────
// PRIVATE classroom bucket (R2_CLASSROOM_BUCKET). No public URL exists for
// these objects — the ONLY read path is a short-lived presigned GET minted by
// the media route AFTER the caller passes canAccessCourse. Never serve these
// via publicUrlForKey / R2_PUBLIC_URL.
// ───────────────────────────────────────────────────────────────────────────

/** Presigned PUT (5 min) for a direct-to-R2 classroom upload. Pins ContentType. */
export async function presignClassroomUpload(
  key: string,
  contentType: string,
): Promise<string> {
  const cmd = new PutObjectCommand({
    Bucket: CLASSROOM_BUCKET,
    Key: key,
    ContentType: contentType,
  });
  return getSignedUrl(r2(), cmd, { expiresIn: 300 });
}

/** Presigned GET (default 15 min) for private classroom streaming/download. */
export async function presignClassroomGet(
  key: string,
  expiresSeconds = 900,
): Promise<string> {
  const cmd = new GetObjectCommand({ Bucket: CLASSROOM_BUCKET, Key: key });
  return getSignedUrl(r2(), cmd, { expiresIn: expiresSeconds });
}

/**
 * Read a private classroom object through the server. Used for PDFs and small
 * attachments so an authenticated, same-origin URL can be framed without
 * exposing the underlying signed R2 URL. `range` is forwarded for browser PDF
 * viewers and resumable downloads.
 */
export async function getClassroomObject(key: string, range?: string) {
  return r2().send(
    new GetObjectCommand({
      Bucket: CLASSROOM_BUCKET,
      Key: key,
      ...(range ? { Range: range } : {}),
    }),
  );
}

/** Delete an object from the private classroom bucket. Call only after reference checks. */
export async function deleteClassroomObject(key: string): Promise<void> {
  await r2().send(new DeleteObjectCommand({ Bucket: CLASSROOM_BUCKET, Key: key }));
}

/** HEAD a classroom object to confirm an upload landed with the expected type. */
export async function headClassroomObject(key: string): Promise<HeadResult | null> {
  try {
    const res = await r2().send(
      new HeadObjectCommand({ Bucket: CLASSROOM_BUCKET, Key: key }),
    );
    return { contentType: res.ContentType, contentLength: res.ContentLength };
  } catch {
    return null;
  }
}

/** Server-side PUT of bytes into the private classroom bucket (proxied uploads). */
export async function putClassroomObject(
  key: string,
  body: Buffer,
  contentType: string,
): Promise<void> {
  await r2().send(
    new PutObjectCommand({
      Bucket: CLASSROOM_BUCKET,
      Key: key,
      Body: body,
      ContentType: contentType,
    }),
  );
}
