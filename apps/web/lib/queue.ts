import { Queue } from "bullmq";
import IORedis from "ioredis";

let queue: Queue | null = null;

export function getDocumentQueue() {
  if (queue) return queue;
  const connection = new IORedis(process.env.REDIS_URL ?? "redis://localhost:6379", {
    maxRetriesPerRequest: null
  });
  queue = new Queue("document-processing", { connection });
  return queue;
}
