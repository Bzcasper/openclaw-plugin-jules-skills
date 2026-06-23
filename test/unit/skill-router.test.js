import { describe, it } from 'node:test';
import assert from 'node:assert';
import { createSkillRouter } from '../../lib/skill-router.js';

describe('SkillRouter', () => {
  const mockJules = {
    createSession: async () => ({ name: 'sessions/test', state: 'QUEUED' }),
    getSession: async () => ({ state: 'COMPLETED' }),
    listActivities: async () => [],
    listSources: async () => [{ name: 'sources/test-repo' }],
    approvePlan: async () => ({}),
    sendMessage: async () => ({}),
  };

  const mockStore = {
    persistSession: async () => {},
    getSession: async () => null,
  };

  it('creates a router', () => {
    const router = createSkillRouter({ jules: mockJules, store: mockStore });
    assert.ok(router);
    assert.ok(typeof router.runFleetPipeline === 'function');
  });

  it('has runFleetPipeline method', async () => {
    const router = createSkillRouter({ jules: mockJules, store: mockStore });
    assert.ok(router.runFleetPipeline);
  });
});
