import { mkdir, readFile, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { hasS3Credentials } from "../config/env.js";
import { ApiError } from "../http/errors.js";

/**
 * Resolves the configured private upload root directory.
 * Note: S3-compatible SDK adapter (@aws-sdk/client-s3) is pending approved B2World credentials
 * and bucket provisioning; until then files persist on MEMENTO_PRIVATE_UPLOAD_DIR (persistent
 * Railway Volume in staging/production).
 */
export function privateUploadRoot(): string {
  if (process.env.MEMENTO_PRIVATE_UPLOAD_DIR) {
    return path.resolve(process.env.MEMENTO_PRIVATE_UPLOAD_DIR);
  }
  return fileURLToPath(new URL("../../private-uploads", import.meta.url));
}

export function activeStorageMode(): "local_filesystem" | "s3_pending_adapter" {
  return hasS3Credentials() ? "s3_pending_adapter" : "local_filesystem";
}

export function resolveSafePrivatePath(storageKey: string): string {
  const root = privateUploadRoot();
  const base = path.basename(storageKey);
  if (!base || base === "." || base === "..") {
    throw new ApiError(400, "INVALID_STORAGE_KEY", "Invalid file reference.");
  }
  const target = path.resolve(root, base);
  if (!target.startsWith(root + path.sep)) {
    throw new ApiError(400, "INVALID_STORAGE_KEY", "Invalid file reference.");
  }
  return target;
}

export async function writePrivateObject(storageKey: string, data: Buffer): Promise<void> {
  const root = privateUploadRoot();
  await mkdir(root, { recursive: true });
  await writeFile(resolveSafePrivatePath(storageKey), data);
}

export async function readPrivateObject(storageKey: string): Promise<Buffer> {
  return readFile(resolveSafePrivatePath(storageKey));
}

export async function deletePrivateObject(storageKey: string): Promise<void> {
  await unlink(resolveSafePrivatePath(storageKey));
}
