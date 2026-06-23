import { describe, it } from 'node:test';
import assert from 'node:assert';
import { createMcpBridge } from '../../lib/mcp-bridge.js';

describe('McpBridge', () => {
  it('creates a bridge instance', () => {
    const bridge = createMcpBridge({ port: 3334 });
    assert.ok(bridge);
    assert.ok(typeof bridge.registerTool === 'function');
    assert.ok(typeof bridge.connectToJulesMcp === 'function');
    assert.ok(typeof bridge.createMcpServer === 'function');
    assert.ok(typeof bridge.listClients === 'function');
    assert.ok(typeof bridge.listTools === 'function');
    assert.ok(typeof bridge.disconnect === 'function');
  });

  it('registers a tool with handler then schema', () => {
    const bridge = createMcpBridge({ port: 3334 });
    bridge.registerTool('test-tool', async () => 'ok', { description: 'A test tool' });
    const tools = bridge.listTools();
    assert.ok(Array.isArray(tools));
    assert.ok(tools.length >= 1);
  });

  it('lists tools', () => {
    const bridge = createMcpBridge({ port: 3334 });
    const tools = bridge.listTools();
    assert.ok(Array.isArray(tools));
  });

  it('lists clients', () => {
    const bridge = createMcpBridge({ port: 3334 });
    const clients = bridge.listClients();
    assert.ok(Array.isArray(clients));
  });
});
