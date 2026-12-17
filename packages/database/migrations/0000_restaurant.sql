CREATE TABLE "reservations" (
	"id" uuid PRIMARY KEY NOT NULL,
	"date" date NOT NULL,
	"time" text NOT NULL,
	"guests" integer NOT NULL,
	"name" text NOT NULL,
	"email" text NOT NULL,
	"notes" text NOT NULL,
	"status" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "configuration" (
	"id" integer PRIMARY KEY NOT NULL,
	"value" jsonb NOT NULL
);
--> statement-breakpoint
CREATE TABLE "menu" (
	"id" uuid PRIMARY KEY NOT NULL,
	"value" jsonb NOT NULL,
	"position" integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX "sitting" ON "reservations" USING btree ("date","time");