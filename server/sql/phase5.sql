-- Run once on a database that was created before Phase 5 was finished:
--   psql fitness -f server/sql/phase5.sql
-- create_all only creates missing tables, so it can't add these to tables that already exist.
-- A brand new database gets both automatically and doesn't need this file.
--
-- If either one fails, nothing is changed. It means there are rows that already break the rule.
-- Find them with:
--   SELECT lower(name), count(*) FROM exercise GROUP BY 1 HAVING count(*) > 1;
--   SELECT * FROM set_entry WHERE (reps IS NULL) = (duration_seconds IS NULL);

\set ON_ERROR_STOP on

BEGIN;

-- No two exercises with the same name, ignoring case
CREATE UNIQUE INDEX uq_exercise_name_lower ON exercise (lower(name));

-- Exactly one of reps / duration_seconds
ALTER TABLE set_entry
    ADD CONSTRAINT ck_set_entry_reps_or_duration
    CHECK ((reps IS NULL) <> (duration_seconds IS NULL));

COMMIT;
