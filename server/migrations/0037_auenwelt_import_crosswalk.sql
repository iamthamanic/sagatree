-- Auenwelt Phase B: durable owner-scoped sourceId → runtimeId crosswalk.
-- Opt-in provision only — never auto-bootstrapped.

CREATE TABLE IF NOT EXISTS auenwelt_import_crosswalk (
  owner_user_id TEXT NOT NULL,
  package_id TEXT NOT NULL,
  data_version TEXT NOT NULL,
  entity_kind TEXT NOT NULL,
  source_id TEXT NOT NULL,
  runtime_id TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  PRIMARY KEY (owner_user_id, package_id, data_version, entity_kind, source_id)
) STRICT;

CREATE UNIQUE INDEX IF NOT EXISTS auenwelt_import_crosswalk_runtime_uidx
  ON auenwelt_import_crosswalk (owner_user_id, package_id, data_version, entity_kind, runtime_id);

CREATE INDEX IF NOT EXISTS auenwelt_import_crosswalk_owner_idx
  ON auenwelt_import_crosswalk (owner_user_id, package_id);
