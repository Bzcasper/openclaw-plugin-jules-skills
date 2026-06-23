import { describe, it } from 'node:test';
import assert from 'node:assert';
import { createRetryEngine } from '../../lib/retry-engine.js';

describe('RetryEngine', () => {
  it('creates a retry engine', () => {
    const retry = createRetryEngine({
      createSession: async () => ({ name: 'sessions/test', state: 'QUEUED' }),
      getSession: async () => ({ state: 'COMPLETED' }),
    });
    assert.ok(retry);
    assert.ok(typeof retry.createWithRetry === 'function');
    assert.ok(typeof retry.getHistory === 'function');
    assert.ok(typeof retry.getAllHistories === 'function');
  });

  it('creates with retry succeeds first try', async () => {
    let attempts = 0;
    const mockJules = {
      createSession: async () => {
        attempts++;
        return { name: 'sessions/test-123', state: 'QUEUED' };
      },
      getSession: async () => ({ state: 'COMPLETED' }),
      listActivities: async () => [],
    };

    const retry = createRetryEngine(mockJules, { maxRetries: 3, baseDelayMs: 10 });
    const result = await retry.createWithRetry({ prompt: 'test task' });
    assert.strictEqual(attempts, 1);
    assert.ok(result);
  });

  it('retries on failure then succeeds', async () => {
    let attempts = 0;
    const mockJules = {
      createSession: async () => {
        attempts++;
        if (attempts < 3) throw new Error('Temporary failure');
        return { name: 'sessions/test-123', state: 'QUEUED' };
      },
      getSession: async () => ({ state: 'COMPLETED' }),
      listActivities: async () => [],
    };

    const retry = createRetryEngine(mockJules, { maxRetries: 3, baseDelayMs: 10 });
    const result = await retry.createWithRetry({ prompt: 'test task' });
    assert.strictEqual(attempts, 3);
    assert.ok(result);
  });

  it('getAllHistories returns a Map', async () => {
    const mockJules = {
      createSession: async () => ({ name: 'sessions/h1', state: 'QUEUED' }),
      getSession: async () => ({ state: 'COMPLETED' }),
      listActivities: async () => [],
    };

    const retry = createRetryEngine(mockJules, { maxRetries: 1, baseDelayMs: 10 });
    await retry.createWithRetry({ prompt: 'test' });
    const histories = retry.getAllHistories();
    assert.ok(histories);
  });
});
