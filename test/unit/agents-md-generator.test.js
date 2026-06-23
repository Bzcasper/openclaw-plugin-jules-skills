import { describe, it } from 'node:test';
import assert from 'node:assert';
import { createAgentsMdGenerator } from '../../lib/agents-md-generator.js';

describe('AgentsMdGenerator', () => {
  const gen = createAgentsMdGenerator();

  it('generates from package.json', () => {
    const pkg = {
      name: 'my-app',
      description: 'A test app',
      scripts: { test: 'jest', build: 'webpack' },
      dependencies: { react: '^18.0.0' },
      devDependencies: { jest: '^29.0.0' }
    };
    const md = gen.fromPackageJson(pkg);
    assert.ok(typeof md === 'string');
    assert.ok(md.length > 0);
  });

  it('generates from file list', () => {
    const files = ['src/index.js', 'src/utils.js', 'test/index.test.js', 'package.json'];
    const md = gen.fromFileList(files);
    assert.ok(typeof md === 'string');
    assert.ok(md.length > 0);
  });

  it('generates using generate method', () => {
    const md = gen.generate({ repoName: 'test-app', description: 'A test' });
    assert.ok(typeof md === 'string');
    assert.ok(md.length > 0);
  });

  it('handles empty package.json', () => {
    const md = gen.fromPackageJson({});
    assert.ok(typeof md === 'string');
    assert.ok(md.length > 0);
  });

  it('handles empty file list', () => {
    const md = gen.fromFileList([]);
    assert.ok(typeof md === 'string');
  });
});
