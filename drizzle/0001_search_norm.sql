-- Custom SQL migration file, put your code below! --
-- Search normalisation (src/lib/search): lower case and strip accents and macrons, so
-- "Māngere", "MANGERE" and "mangere" match. unaccent() itself is only STABLE, so this
-- IMMUTABLE wrapper (pinned to the public dictionary) is what the search indexes use.
CREATE EXTENSION IF NOT EXISTS unaccent;--> statement-breakpoint
CREATE OR REPLACE FUNCTION search_norm(text) RETURNS text
  LANGUAGE sql IMMUTABLE PARALLEL SAFE STRICT
  RETURN lower(public.unaccent('public.unaccent'::regdictionary, $1));
