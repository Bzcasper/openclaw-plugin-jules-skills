import { describe, it } from 'node:test';
import assert from 'node:assert';
import { createStreamMonitor } from '../../lib/stream-monitor.js';

describe('StreamMonitor', () => {
  it('creates a monitor instance', () => {
    const monitor = createStreamMonitor({ apiKey: 'test-key' });
    assert.ok(monitor);
    assert.ok(typeof monitor.streamSession === 'function');
    assert.ok(typeof monitor.getActiveStreams === 'function');
    assert.ok(typeof monitor.cancelStream === 'function');
  });

  it('tracks active streams', () => {
    const monitor = createStreamMonitor({ apiKey: 'test-key' });
    const streams = monitor.getActiveStreams();
    assert.ok(Array.isArray(streams));
    assert.strictEqual(streams.length, 0);
  });

  it('cancels a non-existent stream gracefully', async () => {
    const monitor = createStreamMonitor({ apiKey: 'test-key' });
    await monitor.cancelStream('nonexistent');
  });
});
