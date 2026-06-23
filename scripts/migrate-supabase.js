/**
 * Supabase Migration Script
 * 
 * Creates the jules_sessions and jules_activities tables
 * in your Supabase project.
 */

const SUPABASE_URL = process.env.SUPABASE_URL;
const SUPABASE_KEY = process.env.SUPABASE_KEY;

if (!SUPABASE_URL || !SUPABASE_KEY) {
  console.error('Set SUPABASE_URL and SUPABASE_KEY environment variables');
  process.exit(1);
}

const migrations = [
  {
    name: 'jules_sessions',
    sql: `
      CREATE TABLE IF NOT EXISTS jules_sessions (
        id BIGSERIAL PRIMARY KEY,
        session_id TEXT UNIQUE NOT NULL,
        source_id TEXT,
        status TEXT NOT NULL DEFAULT 'pending',
        prompt TEXT,
        base_branch TEXT DEFAULT 'main',
        pr_url TEXT,
        metadata JSONB DEFAULT '{}',
        created_at TIMESTAMPTZ DEFAULT NOW(),
        updated_at TIMESTAMPTZ DEFAULT NOW()
      );

      CREATE INDEX IF NOT EXISTS idx_jules_sessions_status ON jules_sessions(status);
      CREATE INDEX IF NOT EXISTS idx_jules_sessions_created ON jules_sessions(created_at DESC);
    `
  },
  {
    name: 'jules_activities',
    sql: `
      CREATE TABLE IF NOT EXISTS jules_activities (
        id BIGSERIAL PRIMARY KEY,
        session_id TEXT NOT NULL REFERENCES jules_sessions(session_id),
        type TEXT NOT NULL,
        content TEXT,
        metadata JSONB DEFAULT '{}',
        created_at TIMESTAMPTZ DEFAULT NOW()
      );

      CREATE INDEX IF NOT EXISTS idx_jules_activities_session ON jules_activities(session_id);
    `
  }
];

async function runMigration(migration) {
  const response = await fetch(`${SUPABASE_URL}/rest/v1/rpc/exec`, {
    method: 'POST',
    headers: {
      'apikey': SUPABASE_KEY,
      'Authorization': `Bearer ${SUPABASE_KEY}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({ query: migration.sql })
  });

  if (!response.ok) {
    // Try direct SQL execution via REST
    const altResponse = await fetch(`${SUPABASE_URL}/rest/v1/`, {
      method: 'POST',
      headers: {
        'apikey': SUPABASE_KEY,
        'Authorization': `Bearer ${SUPABASE_KEY}`,
        'Content-Type': 'application/json',
        'Prefer': 'return=minimal'
      },
      body: JSON.stringify({ query: migration.sql })
    });

    if (!altResponse.ok) {
      console.error(`Migration ${migration.name} failed:`, await altResponse.text());
      return false;
    }
  }

  console.log(`✓ Migration ${migration.name} applied`);
  return true;
}

async function main() {
  console.log('Running Supabase migrations...');
  for (const migration of migrations) {
    await runMigration(migration);
  }
  console.log('Migrations complete');
}

main().catch(console.error);
