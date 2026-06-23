/**
 * Test Connection Script
 * 
 * Validates Jules API key and lists available sources.
 */

import { createJulesClient } from '../lib/jules-client.js';

async function testConnection() {
  const apiKey = process.env.JULES_API_KEY;
  if (!apiKey) {
    console.error('JULES_API_KEY not set');
    process.exit(1);
  }

  const jules = createJulesClient({ apiKey });

  try {
    console.log('Testing Jules API connection...');
    const sources = await jules.listSources();
    console.log(`✓ Connected. Found ${sources.length} sources:`);
    for (const source of sources) {
      console.log(`  - ${source.id}: ${source.name} (${source.url})`);
    }

    console.log('\nTesting session listing...');
    const sessions = await jules.listSessions({ pageSize: 5 });
    console.log(`✓ Found ${sessions.length} recent sessions`);
  } catch (err) {
    console.error(`✗ Connection failed: ${err.message}`);
    process.exit(1);
  }
}

testConnection();
