import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { dirname, join, normalize } from "node:path";
import {
  CreateBucketCommand,
  DeleteObjectCommand,
  GetObjectCommand,
  HeadBucketCommand,
  PutObjectCommand,
  S3Client
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";

function getStorageProvider() {
  return process.env.STORAGE_PROVIDER ?? "local";
}

function getLocalStorageDir() {
  return process.env.LOCAL_STORAGE_DIR ?? "Data/files";
}

function getLocalObjectPath(key: string) {
  const root = normalize(getLocalStorageDir());
  const path = normalize(join(root, key));
  if (!path.startsWith(root)) throw new Error("Storage key invalida.");
  return path;
}

export function getS3Client() {
  return new S3Client({
    endpoint: process.env.S3_ENDPOINT,
    region: process.env.S3_REGION ?? "us-east-1",
    credentials: {
      accessKeyId: process.env.S3_ACCESS_KEY_ID ?? "",
      secretAccessKey: process.env.S3_SECRET_ACCESS_KEY ?? ""
    },
    forcePathStyle: process.env.S3_FORCE_PATH_STYLE !== "false"
  });
}

export function getBucketName() {
  const bucket = process.env.S3_BUCKET;
  if (!bucket) throw new Error("S3_BUCKET no esta configurado.");
  return bucket;
}

export async function ensureBucket() {
  if (getStorageProvider() === "local") {
    await mkdir(getLocalStorageDir(), { recursive: true });
    return;
  }

  const client = getS3Client();
  const bucket = getBucketName();
  try {
    await client.send(new HeadBucketCommand({ Bucket: bucket }));
  } catch {
    await client.send(new CreateBucketCommand({ Bucket: bucket }));
  }
}

export async function putPrivateObject(input: {
  key: string;
  body: Buffer;
  contentType: string;
  metadata?: Record<string, string>;
}) {
  if (getStorageProvider() === "local") {
    const path = getLocalObjectPath(input.key);
    await mkdir(dirname(path), { recursive: true });
    await writeFile(path, input.body);
    return;
  }

  await ensureBucket();
  await getS3Client().send(
    new PutObjectCommand({
      Bucket: getBucketName(),
      Key: input.key,
      Body: input.body,
      ContentType: input.contentType,
      Metadata: input.metadata
    })
  );
}

export async function getPrivateObjectBuffer(key: string) {
  if (getStorageProvider() === "local") {
    return readFile(getLocalObjectPath(key));
  }

  const response = await getS3Client().send(
    new GetObjectCommand({
      Bucket: getBucketName(),
      Key: key
    })
  );
  if (!response.Body) throw new Error("El objeto no tiene contenido.");
  return Buffer.from(await response.Body.transformToByteArray());
}

export async function deletePrivateObject(key: string) {
  if (getStorageProvider() === "local") {
    await rm(getLocalObjectPath(key), { force: true });
    return;
  }

  await getS3Client().send(
    new DeleteObjectCommand({
      Bucket: getBucketName(),
      Key: key
    })
  );
}

export async function createReadUrl(key: string, expiresInSeconds = 300) {
  if (getStorageProvider() === "local") {
    throw new Error("El storage local se sirve mediante rutas autenticadas de la aplicacion.");
  }

  return getSignedUrl(
    getS3Client(),
    new GetObjectCommand({
      Bucket: getBucketName(),
      Key: key
    }),
    { expiresIn: expiresInSeconds }
  );
}
