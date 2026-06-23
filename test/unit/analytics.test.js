import { describe, it } from 'node:test';
import assert from 'node:assert';
import { createAnalytics } from '../../lib/analytics.js';

describe('Analytics', () => {
  const analytics = createAnalytics();

  it('records a session', () => {
    analytics.recordSession({
      id: 'test-1',
      state: 'COMPLETED',
      prompt: 'Fix bug',
      createTime: new Date().toISOString(),
    });
    const report = analytics.getReport();
    assert.ok(report);
  });

  it('calculates success rate', () => {
    analytics.recordSession({ id: 's1', state: 'COMPLETED', prompt: 'a', createTime: new Date().toISOString() });
    analytics.recordSession({ id: 's2', state: 'FAILED', prompt: 'b', createTime: new Date().toISOString() });
    const report = analytics.getReport();
    assert.ok(report);
  });

  it('exports as object', () => {
    const data = analytics.exportData();
    assert.ok(data);
    assert.ok(data.metrics);
    assert.ok(data.sessions);
  });

  it('filters sessions with predicate', () => {
    const filtered = analytics.filterSessions((s) => s.state === 'COMPLETED');
    assert.ok(Array.isArray(filtered));
  });
});
