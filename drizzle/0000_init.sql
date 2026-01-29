-- Cyber Ops Hub - initial schema

DO $$ BEGIN
  CREATE TYPE "stream_item_type" AS ENUM ('task', 'event', 'approval', 'log');
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

--> statement-breakpoint

DO $$ BEGIN
  CREATE TYPE "stream_status" AS ENUM (
    'todo',
    'in_progress',
    'blocked',
    'done',
    'pending',
    'approved',
    'rejected',
    'open',
    'investigating',
    'resolved',
    'info',
    'warning',
    'error'
  );
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

--> statement-breakpoint

CREATE TABLE IF NOT EXISTS "workspaces" (
  "id" SERIAL PRIMARY KEY,
  "name" TEXT NOT NULL UNIQUE,
  "created_at" TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

--> statement-breakpoint

CREATE TABLE IF NOT EXISTS "actors" (
  "id" SERIAL PRIMARY KEY,
  "workspace_id" INTEGER NOT NULL REFERENCES "workspaces"("id") ON DELETE CASCADE,
  "kind" TEXT NOT NULL DEFAULT 'guest',
  "display_name" TEXT NOT NULL,
  "created_at" TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

--> statement-breakpoint

CREATE UNIQUE INDEX IF NOT EXISTS "actors_workspace_kind_name_unique"
  ON "actors" ("workspace_id", "kind", "display_name");

--> statement-breakpoint

CREATE INDEX IF NOT EXISTS "actors_workspace_id_idx" ON "actors" ("workspace_id");

--> statement-breakpoint

CREATE TABLE IF NOT EXISTS "stream_items" (
  "id" SERIAL PRIMARY KEY,
  "workspace_id" INTEGER NOT NULL REFERENCES "workspaces"("id") ON DELETE CASCADE,
  "actor_id" INTEGER REFERENCES "actors"("id") ON DELETE SET NULL,
  "type" "stream_item_type" NOT NULL,
  "status" "stream_status" NOT NULL,
  "tags" JSONB NOT NULL DEFAULT '[]'::jsonb,
  "payload" JSONB NOT NULL,
  "created_at" TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

--> statement-breakpoint

CREATE INDEX IF NOT EXISTS "stream_items_workspace_id_id_idx" ON "stream_items" ("workspace_id", "id");

--> statement-breakpoint

CREATE INDEX IF NOT EXISTS "stream_items_type_idx" ON "stream_items" ("type");

--> statement-breakpoint

CREATE INDEX IF NOT EXISTS "stream_items_status_idx" ON "stream_items" ("status");

--> statement-breakpoint

CREATE TABLE IF NOT EXISTS "stream_comments" (
  "id" SERIAL PRIMARY KEY,
  "workspace_id" INTEGER NOT NULL REFERENCES "workspaces"("id") ON DELETE CASCADE,
  "stream_item_id" INTEGER NOT NULL REFERENCES "stream_items"("id") ON DELETE CASCADE,
  "actor_id" INTEGER REFERENCES "actors"("id") ON DELETE SET NULL,
  "body" TEXT NOT NULL,
  "created_at" TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

--> statement-breakpoint

CREATE INDEX IF NOT EXISTS "stream_comments_item_id_idx" ON "stream_comments" ("stream_item_id");

--> statement-breakpoint

CREATE INDEX IF NOT EXISTS "stream_comments_workspace_id_idx" ON "stream_comments" ("workspace_id");

--> statement-breakpoint

-- default workspace + guest actor (no auth yet)
INSERT INTO "workspaces" ("name")
VALUES ('default')
ON CONFLICT ("name") DO NOTHING;

--> statement-breakpoint

INSERT INTO "actors" ("workspace_id", "kind", "display_name")
SELECT w."id", 'guest', 'guest'
FROM "workspaces" w
WHERE w."name" = 'default'
ON CONFLICT ("workspace_id", "kind", "display_name") DO NOTHING;

