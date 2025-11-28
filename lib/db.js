import { Pool } from 'pg'

const databaseUrl = process.env.DATABASE_URL

console.log('DATABASE_URL seen by server:', databaseUrl)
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
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS task_logs (
      id SERIAL PRIMARY KEY,
      housemate_id INTEGER NOT NULL REFERENCES housemates(id) ON DELETE CASCADE,
      task_code TEXT NOT NULL,
      points NUMERIC(8,2) NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE INDEX IF NOT EXISTS idx_task_logs_housemate_id ON task_logs(housemate_id);
    CREATE INDEX IF NOT EXISTS idx_task_logs_created_at ON task_logs(created_at DESC);
  `)
}

export async function ensureSchema() {
  if (!globalThis.pgPool.schemaReady) {
    globalThis.pgPool.schemaReady = createSchema()
  }

  return globalThis.pgPool.schemaReady
}
