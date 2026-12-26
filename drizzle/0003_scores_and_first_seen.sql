CREATE TABLE "dish_score" (
	"place_id" uuid NOT NULL,
	"dish_id" uuid NOT NULL,
	"score" real,
	"weight_total" real NOT NULL,
	"review_count" integer NOT NULL,
	"computed_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "dish_score_place_id_dish_id_pk" PRIMARY KEY("place_id","dish_id")
);
--> statement-breakpoint
ALTER TABLE "place_score" ADD COLUMN "editorial_rank" integer;--> statement-breakpoint
ALTER TABLE "place" ADD COLUMN "first_seen_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "dish_score" ADD CONSTRAINT "dish_score_place_id_place_id_fk" FOREIGN KEY ("place_id") REFERENCES "public"."place"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "dish_score" ADD CONSTRAINT "dish_score_dish_id_dish_id_fk" FOREIGN KEY ("dish_id") REFERENCES "public"."dish"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "dish_score_dish_idx" ON "dish_score" USING btree ("dish_id");