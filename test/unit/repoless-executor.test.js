import { describe, it } from 'node:test';
import assert from 'node:assert';
import { createRepolessExecutor } from '../../lib/repoless-executor.js';

describe('RepolessExecutor', () => {
  it('creates an executor instance', () => {
    const executor = createRepolessExecutor({ apiKey: 'test-key' });
    assert.ok(executor);
    assert.ok(typeof executor.execute === 'function');
    assert.ok(typeof executor.executeBatch === 'function');
  });
});
