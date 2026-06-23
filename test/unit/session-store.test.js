import { describe, it } from 'node:test';
import assert from 'node:assert';
import { createSessionStore } from '../../lib/session-store.js';

describe('SessionStore', () => {
  it('creates a store instance', () => {
    const store = createSessionStore({});
    assert.ok(store);
    assert.ok(typeof store.persistSession === 'function');
    assert.ok(typeof store.writeMemory === 'function');
    assert.ok(typeof store.query === 'function');
  });

  it('handles persist without supabase gracefully', async () => {
    const store = createSessionStore({});
    await store.persistSession({ id: 'test', state: 'COMPLETED' });
  });

  it('handles writeMemory without mem0 gracefully', async () => {
    const store = createSessionStore({});
    await store.writeMemory({ id: 'test', content: 'hello' });
  });

  it('handles query without backend gracefully', async () => {
    const store = createSessionStore({});
    const result = await store.query('test query');
    assert.ok(result);
  });
});
