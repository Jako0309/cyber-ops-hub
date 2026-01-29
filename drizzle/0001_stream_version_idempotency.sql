-- Add optimistic locking + idempotency keys

ALTER TABLE "stream_items"
  ADD COLUMN IF NOT EXISTS "version" INTEGER NOT NULL DEFAULT 0;

--> statement-breakpoint

CREATE TABLE IF NOT EXISTS "idempotency_keys" (
  "id" SERIAL PRIMARY KEY,
  "workspace_id" INTEGER NOT NULL REFERENCES "workspaces"("id") ON DELETE CASCADE,
  "actor_id" INTEGER NOT NULL REFERENCES "actors"("id") ON DELETE CASCADE,
  "key" TEXT NOT NULL,
  "item_id" INTEGER NOT NULL REFERENCES "stream_items"("id") ON DELETE CASCADE,
  "event_id" INTEGER REFERENCES "stream_items"("id") ON DELETE CASCADE,
  "created_at" TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

--> statement-breakpoint

CREATE UNIQUE INDEX IF NOT EXISTS "idempotency_keys_unique"
  ON "idempotency_keys" ("workspace_id", "actor_id", "key");

--> statement-breakpoint

CREATE INDEX IF NOT EXISTS "idempotency_keys_item_id_idx"
  ON "idempotency_keys" ("item_id");

