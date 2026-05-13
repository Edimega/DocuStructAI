CREATE TYPE "document_type" AS ENUM ('invoice', 'resume');
CREATE TYPE "document_status" AS ENUM ('uploaded', 'extracting_text', 'extracting_fields', 'validation_failed', 'needs_review', 'approved', 'rejected');

CREATE TABLE "organizations" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "name" text NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE "users" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "organization_id" uuid NOT NULL REFERENCES "organizations"("id") ON DELETE cascade,
  "email" text NOT NULL UNIQUE,
  "name" text NOT NULL,
  "password_hash" text NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE "documents" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "organization_id" uuid NOT NULL REFERENCES "organizations"("id") ON DELETE cascade,
  "uploaded_by_id" uuid NOT NULL REFERENCES "users"("id"),
  "approved_by_id" uuid REFERENCES "users"("id"),
  "type" "document_type" NOT NULL,
  "status" "document_status" DEFAULT 'uploaded' NOT NULL,
  "original_name" text NOT NULL,
  "storage_key" text NOT NULL UNIQUE,
  "mime_type" text NOT NULL,
  "size_bytes" integer NOT NULL,
  "text_preview" text,
  "extraction" jsonb,
  "validation_issues" jsonb DEFAULT '[]'::jsonb NOT NULL,
  "model" text,
  "prompt_version" text,
  "schema_version" text,
  "processing_error" text,
  "approved_at" timestamp with time zone,
  "rejected_at" timestamp with time zone,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE "extraction_runs" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "document_id" uuid NOT NULL REFERENCES "documents"("id") ON DELETE cascade,
  "model" text NOT NULL,
  "prompt_version" text NOT NULL,
  "schema_version" text NOT NULL,
  "status" text NOT NULL,
  "cost_usd_cents" integer DEFAULT 0 NOT NULL,
  "duration_ms" integer,
  "error" text,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "finished_at" timestamp with time zone
);

CREATE TABLE "audit_events" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "organization_id" uuid NOT NULL REFERENCES "organizations"("id") ON DELETE cascade,
  "document_id" uuid REFERENCES "documents"("id") ON DELETE cascade,
  "user_id" uuid REFERENCES "users"("id"),
  "action" text NOT NULL,
  "metadata" jsonb DEFAULT '{}'::jsonb NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE "api_keys" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "organization_id" uuid NOT NULL REFERENCES "organizations"("id") ON DELETE cascade,
  "name" text NOT NULL,
  "key_hash" text NOT NULL,
  "active" boolean DEFAULT true NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE INDEX "users_organization_id_idx" ON "users" ("organization_id");
CREATE INDEX "documents_organization_id_idx" ON "documents" ("organization_id");
CREATE INDEX "documents_status_idx" ON "documents" ("status");
CREATE INDEX "extraction_runs_document_id_idx" ON "extraction_runs" ("document_id");
CREATE INDEX "audit_events_organization_id_idx" ON "audit_events" ("organization_id");
CREATE INDEX "audit_events_document_id_idx" ON "audit_events" ("document_id");
CREATE INDEX "api_keys_organization_id_idx" ON "api_keys" ("organization_id");
