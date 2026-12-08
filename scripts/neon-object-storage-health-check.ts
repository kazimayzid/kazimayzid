import "dotenv/config";

import {
  DeleteObjectCommand,
  GetObjectCommand,
  PutObjectCommand,
} from "@aws-sdk/client-s3";
import { randomUUID } from "node:crypto";
import { getStorageClient, NEON_UPLOADS_BUCKET } from "../src/server/storage";

const client = getStorageClient();
const key = `health-check/${randomUUID()}.txt`;
const payload = `Neon Object Storage health check ${randomUUID()}`;
let uploaded = false;

try {
  await client.send(
    new PutObjectCommand({
      Bucket: NEON_UPLOADS_BUCKET,
      Key: key,
      Body: payload,
      ContentType: "text/plain",
    }),
  );
  uploaded = true;

  const result = await client.send(
    new GetObjectCommand({ Bucket: NEON_UPLOADS_BUCKET, Key: key }),
  );
  const received = await result.Body?.transformToString();
  if (received !== payload) throw new Error("Storage round trip did not match.");

  await client.send(new DeleteObjectCommand({ Bucket: NEON_UPLOADS_BUCKET, Key: key }));
  uploaded = false;
  process.stdout.write("Neon Object Storage upload, download, and cleanup succeeded.\n");
} catch {
  process.stderr.write("Neon Object Storage health check failed; details are redacted.\n");
  process.exitCode = 1;
} finally {
  if (uploaded) {
    try {
      await client.send(new DeleteObjectCommand({ Bucket: NEON_UPLOADS_BUCKET, Key: key }));
      process.stderr.write("Temporary health-check object was removed.\n");
    } catch {
      process.stderr.write("Temporary health-check object cleanup failed.\n");
      process.exitCode = 1;
    }
  }
  client.destroy();
}
