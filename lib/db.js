import { Pool } from 'pg'
import { DEFAULT_HOUSEMATES } from '@/lib/housemates'

const databaseUrl = process.env.DATABASE_URL

if (!databaseUrl) {
  throw new Error(
    'DATABASE_URL env variable is missing. Set it in .env before running the app.'
  )
}

const globalForPool = globalThis.pgPool ?? {
  pool: new Pool({
    connectionString: databaseUrl,
    ssl:
      process.env.NODE_ENV === 'production'
        ? { rejectUnauthorized: false }
        : false,
  }),
  schemaReady: null,
}

if (!globalThis.pgPool) {
  globalThis.pgPool = globalForPool
}

export const pool = globalThis.pgPool.pool

async function createSchema() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS housemates (
      id SERIAL PRIMARY KEY,
      name TEXT NOT NULL UNIQUE,
      active BOOLEAN NOT NULL DEFAULT TRUE,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS task_logs (
      id SERIAL PRIMARY KEY,
      housemate_id INTEGER NOT NULL REFERENCES housemates(id) ON DELETE CASCADE,
      task_code TEXT NOT NULL,
      points NUMERIC(8,2) NOT NULL,
      remarks TEXT,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS task_beneficiaries (
      id SERIAL PRIMARY KEY,
      task_log_id INTEGER NOT NULL REFERENCES task_logs(id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      share NUMERIC(8,2) NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_task_logs_housemate_id ON task_logs(housemate_id);
    CREATE INDEX IF NOT EXISTS idx_task_logs_created_at ON task_logs(created_at DESC);
    CREATE INDEX IF NOT EXISTS idx_task_beneficiaries_log_id ON task_beneficiaries(task_log_id);
  `)

  await pool.query(`
    ALTER TABLE housemates
      ADD COLUMN IF NOT EXISTS active BOOLEAN NOT NULL DEFAULT TRUE;

    ALTER TABLE task_logs
      ADD COLUMN IF NOT EXISTS remarks TEXT;

    CREATE INDEX IF NOT EXISTS idx_housemates_active ON housemates(active);
  `)

  for (const name of DEFAULT_HOUSEMATES) {
    await pool.query(
      `
        INSERT INTO housemates (name, active)
        VALUES ($1, TRUE)
        ON CONFLICT (name) DO NOTHING
      `,
      [name]
    )
  }
}

export async function ensureSchema() {
  if (!globalThis.pgPool.schemaReady) {
    globalThis.pgPool.schemaReady = createSchema()
  }

  return globalThis.pgPool.schemaReady
}
