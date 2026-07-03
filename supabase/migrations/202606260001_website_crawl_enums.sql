-- Phase 5.5: Website Knowledge / Firecrawl Foundation — enums.
-- Isolated in their own migration because Postgres cannot reference a new enum
-- value in the same transaction that creates it (DDL constraint). The tables in
-- 202606260002 and 202606260003 reference these types.

create type public.website_crawl_status as enum (
  'pending',
  'processing',
  'completed',
  'failed',
  'rejected'
);

create type public.website_crawl_review_status as enum (
  'needs_review',
  'approved',
  'rejected'
);

create type public.website_crawl_page_status as enum (
  'pending',
  'processing',
  'ready',
  'failed'
);
