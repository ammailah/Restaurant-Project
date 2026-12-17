CREATE TABLE "images" (
	"file" varchar(80) PRIMARY KEY NOT NULL,
	"data" bytea NOT NULL,
	"created_at" timestamptz NOT NULL DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "rate_limits" (
	"key" varchar(160) PRIMARY KEY NOT NULL,
	"count" integer NOT NULL DEFAULT 1,
	"reset_at" timestamptz NOT NULL
);
--> statement-breakpoint
CREATE INDEX "rate_limits_reset_idx" ON "rate_limits" USING btree ("reset_at");
