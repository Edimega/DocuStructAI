import { Worker } from "bullmq";
import IORedis from "ioredis";
import { and, eq } from "drizzle-orm";
import { extractStructuredData } from "@docustruct/ai";
import { extractionSchema, validateExtraction } from "@docustruct/core";
import { auditEvents, db, documents, extractionRuns } from "@docustruct/db";
import { getPrivateObjectBuffer } from "@docustruct/storage";

async function extractText(buffer: Buffer, mimeType: string) {
  if (mimeType === "application/pdf") {
    const { PDFParse } = await import("pdf-parse");
    const parser = new PDFParse({ data: buffer });
    try {
      const parsed = await parser.getText();
      return parsed.text.trim();
    } finally {
      await parser.destroy();
    }
  }
  return "";
}

async function markDocumentError(documentId: string, organizationId: string, message: string) {
  await db
    .update(documents)
    .set({
      status: "validation_failed",
      processingError: message.slice(0, 1000),
      updatedAt: new Date()
    })
    .where(and(eq(documents.id, documentId), eq(documents.organizationId, organizationId)));

  await db.insert(auditEvents).values({
    organizationId,
    documentId,
    action: "document.processing_failed",
    metadata: { error: message.slice(0, 500) }
  });
}

async function processDocument(documentId: string) {
  const [document] = await db.select().from(documents).where(eq(documents.id, documentId)).limit(1);
  if (!document) throw new Error(`Documento ${documentId} no existe.`);
  if (document.status === "approved" || document.status === "rejected") return;

  const startedAt = Date.now();
  const model =
    process.env.AI_PROVIDER === "local"
      ? process.env.LOCAL_OCR_MODEL ?? "deepseek-ai/DeepSeek-OCR-GGUF:Q4_0"
      : process.env.OPENROUTER_MODEL ?? "baidu/qianfan-ocr-fast:free";

  const [run] = await db
    .insert(extractionRuns)
    .values({
      documentId: document.id,
      model,
      promptVersion: "prompt.v1",
      schemaVersion: document.schemaVersion ?? `${document.type}.v1`,
      status: "running"
    })
    .returning();

  try {
    await db
      .update(documents)
      .set({ status: "extracting_text", processingError: null, updatedAt: new Date() })
      .where(eq(documents.id, document.id));

    const buffer = await getPrivateObjectBuffer(document.storageKey);
    const text = await extractText(buffer, document.mimeType);

    await db
      .update(documents)
      .set({
        textPreview: text ? text.slice(0, 1200) : null,
        status: "extracting_fields",
        updatedAt: new Date()
      })
      .where(eq(documents.id, document.id));

    const extraction = await extractStructuredData({
      documentType: document.type,
      text,
      mimeType: document.mimeType,
      filename: document.originalName,
      fileBase64: document.mimeType.startsWith("image/") || !text ? buffer.toString("base64") : undefined
    });
    const parsed = extractionSchema.parse(extraction);
    const issues = validateExtraction(document.type, parsed);

    await db
      .update(documents)
      .set({
        status: "needs_review",
        extraction: parsed,
        validationIssues: issues,
        model: parsed.model,
        promptVersion: parsed.promptVersion,
        schemaVersion: parsed.schemaVersion,
        updatedAt: new Date()
      })
      .where(eq(documents.id, document.id));

    await db
      .update(extractionRuns)
      .set({
        status: "completed",
        durationMs: Date.now() - startedAt,
        finishedAt: new Date()
      })
      .where(eq(extractionRuns.id, run.id));

    await db.insert(auditEvents).values({
      organizationId: document.organizationId,
      documentId: document.id,
      action: "document.extracted",
      metadata: {
        model: parsed.model,
        schemaVersion: parsed.schemaVersion,
        issues: issues.length
      }
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Error desconocido en procesamiento.";
    await markDocumentError(document.id, document.organizationId, message);
    await db
      .update(extractionRuns)
      .set({
        status: "failed",
        error: message.slice(0, 1000),
        durationMs: Date.now() - startedAt,
        finishedAt: new Date()
      })
      .where(eq(extractionRuns.id, run.id));
    throw error;
  }
}

const connection = new IORedis(process.env.REDIS_URL ?? "redis://localhost:6379", {
  maxRetriesPerRequest: null
});

const worker = new Worker(
  "document-processing",
  async (job) => {
    const documentId = job.data?.documentId;
    if (!documentId || typeof documentId !== "string") throw new Error("Job sin documentId valido.");
    await processDocument(documentId);
  },
  { connection, concurrency: 2 }
);

worker.on("completed", (job) => {
  console.info({ jobId: job.id }, "document job completed");
});

worker.on("failed", (job, error) => {
  console.error({ jobId: job?.id, error: error.message }, "document job failed");
});
