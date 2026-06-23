import { describe, it } from 'node:test';
import assert from 'node:assert';
import { createCliBridge } from '../../lib/cli-bridge.js';

describe('CliBridge', () => {
  it('creates a bridge instance', () => {
    const bridge = createCliBridge({ julesApiKey: 'test-key' });
    assert.ok(bridge);
    assert.ok(typeof bridge.isInstalled === 'function');
    assert.ok(typeof bridge.getVersion === 'function');
    assert.ok(typeof bridge.newSession === 'function');
    assert.ok(typeof bridge.list === 'function');
    assert.ok(typeof bridge.pull === 'function');
  });

  it('checks installation status', () => {
    const bridge = createCliBridge({ julesApiKey: 'test-key' });
    const installed = bridge.isInstalled();
    assert.ok(typeof installed === 'boolean');
  });

  it('gets version or null when not installed', () => {
    const bridge = createCliBridge({ julesApiKey: 'test-key' });
    const version = bridge.getVersion();
    // Returns null when jules CLI is not installed
    assert.ok(version === null || typeof version === 'string');
  });
});
