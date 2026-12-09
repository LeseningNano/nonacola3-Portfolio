import "server-only";

import {
  DeleteObjectCommand,
  ListObjectsV2Command,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import type { ManagedBlobListPage } from "@/lib/admin-media";
import {
  buildR2PublicUrl,
  extractR2KeyFromUrl,
  normalizeR2Endpoint,
  normalizeR2PublicUrl,
  R2_CACHE_CONTROL,
  sanitizeEnvValue,
} from "@/lib/r2-url";

type R2Config = {
  endpoint: string;
  bucket: string;
  accessKeyId: string;
  secretAccessKey: string;
  publicUrl: string;
};

let cachedClient: { key: string; client: S3Client } | null = null;

export function getR2Config(): R2Config {
  const bucket = sanitizeEnvValue(process.env.R2_BUCKET);
  const rawEndpoint = sanitizeEnvValue(process.env.R2_ENDPOINT);
  const accessKeyId = sanitizeEnvValue(process.env.R2_ACCESS_KEY_ID);
  const secretAccessKey = sanitizeEnvValue(process.env.R2_SECRET_ACCESS_KEY);
  const rawPublicUrl =
    sanitizeEnvValue(process.env.R2_PUBLIC_URL) ||
    sanitizeEnvValue(process.env.NEXT_PUBLIC_R2_PUBLIC_URL);

  const missing: string[] = [];
  if (!rawEndpoint) missing.push("R2_ENDPOINT");
  if (!bucket) missing.push("R2_BUCKET");
  if (!accessKeyId) missing.push("R2_ACCESS_KEY_ID");
  if (!secretAccessKey) missing.push("R2_SECRET_ACCESS_KEY");
  if (!rawPublicUrl) missing.push("R2_PUBLIC_URL");

  if (missing.length > 0) {
    throw new Error(`Missing R2 env: ${missing.join(", ")}`);
  }

  return {
    endpoint: normalizeR2Endpoint(rawEndpoint, bucket),
    bucket,
    accessKeyId,
    secretAccessKey,
    publicUrl: normalizeR2PublicUrl(rawPublicUrl),
  };
}

function getR2Client(config: R2Config): S3Client {
  const cacheKey = `${config.endpoint}|${config.accessKeyId}`;
  if (cachedClient && cachedClient.key === cacheKey) return cachedClient.client;

  const client = new S3Client({
    region: "auto",
    endpoint: config.endpoint,
    forcePathStyle: true,
    requestChecksumCalculation: "WHEN_REQUIRED",
    responseChecksumValidation: "WHEN_REQUIRED",
    credentials: {
      accessKeyId: config.accessKeyId,
      secretAccessKey: config.secretAccessKey,
    },
  });
  cachedClient = { key: cacheKey, client };
  return client;
}

export async function createPresignedUpload(options: {
  key: string;
  contentType: string;
}): Promise<{
  uploadUrl: string;
  url: string;
  pathname: string;
  headers: Record<string, string>;
}> {
  const config = getR2Config();
  const client = getR2Client(config);

  const command = new PutObjectCommand({
    Bucket: config.bucket,
    Key: options.key,
    ContentType: options.contentType,
    CacheControl: R2_CACHE_CONTROL,
  });

  const uploadUrl = await getSignedUrl(client, command, { expiresIn: 900 });
  return {
    uploadUrl,
    url: buildR2PublicUrl(options.key, config.publicUrl),
    pathname: options.key,
    headers: {
      "Content-Type": options.contentType,
      "Cache-Control": R2_CACHE_CONTROL,
    },
  };
}

export async function listR2ObjectsPage(options?: {
  cursor?: string;
  limit?: number;
}): Promise<ManagedBlobListPage> {
  const config = getR2Config();
  const client = getR2Client(config);
  const response = await client.send(
    new ListObjectsV2Command({
      Bucket: config.bucket,
      MaxKeys: options?.limit ?? 1000,
      ContinuationToken: options?.cursor,
    }),
  );

  const blobs = (response.Contents ?? [])
    .filter((item): item is typeof item & { Key: string } => Boolean(item.Key))
    .map((item) => {
      const url = buildR2PublicUrl(item.Key, config.publicUrl);
      return {
        url,
        downloadUrl: url,
        pathname: item.Key,
        size: item.Size ?? 0,
        uploadedAt: item.LastModified ?? new Date(0),
        etag: item.ETag?.replace(/^"|"$/g, "") ?? "",
      };
    });

  return {
    blobs,
    cursor: response.NextContinuationToken,
    hasMore: Boolean(response.IsTruncated && response.NextContinuationToken),
  };
}

export async function deleteR2ObjectByUrl(url: string): Promise<void> {
  const config = getR2Config();
  const key = extractR2KeyFromUrl(url, config.publicUrl);
  if (!key) {
    throw new Error("URL does not match configured R2 public URL");
  }

  const client = getR2Client(config);
  await client.send(
    new DeleteObjectCommand({
      Bucket: config.bucket,
      Key: key,
    }),
  );
}
