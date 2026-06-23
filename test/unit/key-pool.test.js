import { describe, it, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const KEYS_FILE = path.join(__dirname, '..', '..', '.jules-keys.json');

// Must import after setting up path
const { KeyPool, DAILY_LIMIT, CONCURRENT_LIMIT } = await import('../../lib/key-pool.js');

function cleanup() {
  try { fs.unlinkSync(KEYS_FILE); } catch {}
}

describe('KeyPool', () => {
  let pool;

  beforeEach(() => {
    cleanup();
    pool = new KeyPool();
  });

  afterEach(() => {
    cleanup();
  });

  it('starts empty', () => {
    assert.strictEqual(pool.keys.size, 0);
    assert.strictEqual(pool.getPoolStatus().totalKeys, 0);
  });

  it('adds a key', () => {
    const id = pool.addKey('test-api-key-12345', 'account-1');
    assert.strictEqual(id, 'account-1');
    assert.strictEqual(pool.keys.size, 1);
    assert.strictEqual(pool.getKey('account-1'), 'test-api-key-12345');
  });

  it('generates label if none provided', () => {
    const id = pool.addKey('key-abc');
    assert.strictEqual(id, 'key-1');
  });

  it('removes a key', () => {
    pool.addKey('key-1', 'k1');
    pool.addKey('key-2', 'k2');
    const removed = pool.removeKey('k1');
    assert.strictEqual(removed, true);
    assert.strictEqual(pool.keys.size, 1);
    assert.strictEqual(pool.getKey('k1'), undefined);
  });

  it('returns false removing non-existent key', () => {
    assert.strictEqual(pool.removeKey('nope'), false);
  });

  it('enables and disables keys', () => {
    pool.addKey('key-1', 'k1');
    pool.disableKey('k1');
    assert.strictEqual(pool.getEntry('k1').enabled, false);
    assert.strictEqual(pool.acquire(), null);

    pool.enableKey('k1');
    assert.strictEqual(pool.getEntry('k1').enabled, true);
    assert.notStrictEqual(pool.acquire(), null);
  });

  it('acquires a key', () => {
    pool.addKey('key-1', 'k1');
    const acquired = pool.acquire();
    assert.deepStrictEqual(acquired, { id: 'k1', key: 'key-1', label: 'k1' });
  });

  it('tracks active sessions on acquire', () => {
    pool.addKey('key-1', 'k1');
    pool.acquire();
    assert.strictEqual(pool.getEntry('k1').activeSessions, 1);
    assert.strictEqual(pool.getEntry('k1').todayUsage, 1);
  });

  it('releases a key', () => {
    pool.addKey('key-1', 'k1');
    pool.acquire();
    pool.release('k1');
    assert.strictEqual(pool.getEntry('k1').activeSessions, 0);
  });

  it('does not go below 0 on release', () => {
    pool.addKey('key-1', 'k1');
    pool.release('k1');
    assert.strictEqual(pool.getEntry('k1').activeSessions, 0);
  });

  it('rotates to next key', () => {
    pool.addKey('key-1', 'k1');
    pool.addKey('key-2', 'k2');
    const first = pool.acquire();
    const second = pool.acquire();
    assert.notStrictEqual(first.id, second.id);
  });

  it('returns null when all keys exhausted by concurrent limit', () => {
    pool.addKey('key-1', 'k1');
    for (let i = 0; i < CONCURRENT_LIMIT; i++) {
      pool.acquire();
    }
    assert.strictEqual(pool.acquire(), null);
  });

  it('returns null when daily limit reached', () => {
    pool.addKey('key-1', 'k1');
    for (let i = 0; i < DAILY_LIMIT; i++) {
      pool.acquire();
    }
    assert.strictEqual(pool.acquire(), null);
  });

  it('marks key rate limited', () => {
    pool.addKey('key-1', 'k1');
    const available = pool.markRateLimited('k1', 1000);
    assert.strictEqual(available, 0);
    assert.strictEqual(pool.getEntry('k1').rateLimitedUntil > Date.now(), true);
  });

  it('getAllKeys returns preview not full key', () => {
    pool.addKey('abcdefghijklmnopqrstuvwxyz', 'k1');
    const all = pool.getAllKeys();
    assert.ok(all.k1.keyPreview.startsWith('abcdefgh'));
    assert.ok(all.k1.keyPreview.endsWith('wxyz'));
    assert.ok(!all.k1.keyPreview.includes('abcdefghijklmnopqrstuvwxyz'));
  });

  it('persists to disk and reloads', () => {
    pool.addKey('key-1', 'k1');
    pool.addKey('key-2', 'k2');
    pool.acquire();

    const pool2 = new KeyPool();
    assert.strictEqual(pool2.keys.size, 2);
    assert.strictEqual(pool2.getEntry('k1').activeSessions, 1);
  });

  it('getPoolStatus returns correct shape', () => {
    pool.addKey('key-1', 'k1');
    const status = pool.getPoolStatus();
    assert.strictEqual(status.totalKeys, 1);
    assert.strictEqual(status.enabledKeys, 1);
    assert.strictEqual(status.limits.dailyPerKey, DAILY_LIMIT);
    assert.strictEqual(status.limits.concurrentPerKey, CONCURRENT_LIMIT);
  });
});
