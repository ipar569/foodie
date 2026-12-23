DROP INDEX "place_name_trgm";--> statement-breakpoint
CREATE INDEX "area_name_search_trgm" ON "area" USING gin (search_norm("name") gin_trgm_ops);--> statement-breakpoint
CREATE INDEX "area_name_search_fts" ON "area" USING gin (to_tsvector('simple', search_norm("name")));--> statement-breakpoint
CREATE INDEX "category_name_search_trgm" ON "category" USING gin (search_norm("name") gin_trgm_ops);--> statement-breakpoint
CREATE INDEX "category_name_search_fts" ON "category" USING gin (to_tsvector('simple', search_norm("name")));--> statement-breakpoint
CREATE INDEX "dish_name_search_trgm" ON "dish" USING gin (search_norm("name") gin_trgm_ops);--> statement-breakpoint
CREATE INDEX "dish_name_search_fts" ON "dish" USING gin (to_tsvector('simple', search_norm("name")));--> statement-breakpoint
CREATE INDEX "place_name_search_trgm" ON "place" USING gin (search_norm("name") gin_trgm_ops);--> statement-breakpoint
CREATE INDEX "place_name_search_fts" ON "place" USING gin (to_tsvector('simple', search_norm("name")));