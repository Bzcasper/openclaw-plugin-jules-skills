import { describe, it } from 'node:test';
import assert from 'node:assert';
import { createPromptTemplates } from '../../lib/prompt-templates.js';

describe('PromptTemplates', () => {
  const templates = createPromptTemplates();

  it('lists all templates', () => {
    const list = templates.list();
    assert.ok(Array.isArray(list));
    assert.ok(list.length >= 1);
  });

  it('gets a template by id', () => {
    const t = templates.get('bug-fix');
    assert.ok(t);
  });

  it('returns null for unknown template', () => {
    assert.strictEqual(templates.get('nonexistent'), null);
  });

  it('builds a prompt from template', () => {
    const prompt = templates.build('bug-fix', { issue: '#42', description: 'login fails' });
    assert.ok(typeof prompt === 'string');
    assert.ok(prompt.length > 0);
  });

  it('lists by category', () => {
    const dev = templates.listByCategory('development');
    assert.ok(Array.isArray(dev));
  });

  it('builds optimize template', () => {
    const prompt = templates.build('optimize', { module: 'auth', target: '50%' });
    assert.ok(typeof prompt === 'string');
    assert.ok(prompt.length > 0);
  });

  it('builds security-audit template', () => {
    const prompt = templates.build('security-audit', { scope: 'API endpoints' });
    assert.ok(typeof prompt === 'string');
    assert.ok(prompt.length > 0);
  });

  it('TEMPLATES constant exists', () => {
    assert.ok(templates.TEMPLATES);
    assert.ok(typeof templates.TEMPLATES === 'object');
  });
});
