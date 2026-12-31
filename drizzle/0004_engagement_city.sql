ALTER TABLE "engagement_event" ADD COLUMN "city_id" uuid;--> statement-breakpoint
ALTER TABLE "engagement_event" ADD CONSTRAINT "engagement_event_city_id_city_id_fk" FOREIGN KEY ("city_id") REFERENCES "public"."city"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "engagement_dish_city_time" ON "engagement_event" USING btree ("dish_id","city_id","occurred_at");