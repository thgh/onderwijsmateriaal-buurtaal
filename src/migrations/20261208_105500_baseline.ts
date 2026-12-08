import type { MigrateDownArgs, MigrateUpArgs } from '@payloadcms/db-postgres'

/**
 * Baseline for the existing production schema (created via push during
 * Mongo → Postgres import). Intentionally empty so boot-time prodMigrations
 * only record this checkpoint without recreating tables.
 */
export async function up(_args: MigrateUpArgs): Promise<void> {
  // no-op
}

export async function down(_args: MigrateDownArgs): Promise<void> {
  // no-op
}
