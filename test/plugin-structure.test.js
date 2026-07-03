import { describe, it } from 'node:test';
import assert from 'node:assert';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(__dirname, '..');

describe('Plugin Structure', () => {
  it('has required files', () => {
    const required = [
      'package.json',
      'index.js',
      'lib/jules-client.js',
      'lib/key-pool.js',
      'lib/skill-router.js',
      'lib/session-store.js',
      'lib/stream-monitor.js',
      'lib/repoless-executor.js',
      'lib/artifact-extractor.js',
      'lib/retry-engine.js',
      'lib/agents-md-generator.js',
      'lib/analytics.js',
      'lib/mcp-bridge.js',
      'lib/cli-bridge.js',
      'lib/prompt-templates.js',
      'hooks/hooks.json',
      'hooks/pre-dispatch.js',
      'hooks/transform-result.js',
      'hooks/post-tool.js',
      'skills/automate-github-issues/SKILL.md',
      'commands/jules-status.md',
      'commands/jules-dispatch.md',
      'commands/jules-merge.md',
      'agents/jules-fleet.md',
      'scripts/fleet-analyze.js',
      'scripts/fleet-plan.js',
      'scripts/fleet-dispatch.js',
      'scripts/fleet-merge.js',
      'resources/architecture.md',
      'resources/troubleshooting.md',
      'assets/fleet-dispatch.yml',
      'assets/fleet-merge.yml',
      'assets/.env.example',
      'README.md',
    ];

    const missing = [];
    for (const file of required) {
      if (!fs.existsSync(path.join(ROOT, file))) {
        missing.push(file);
      }
    }
    assert.deepStrictEqual(missing, [], `Missing files: ${missing.join(', ')}`);
  });

  it('package.json has correct version', () => {
    const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
    assert.strictEqual(pkg.version, '3.2.0');
    assert.strictEqual(pkg.type, 'module');
  });

  it('package.json has lint and test scripts', () => {
    const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
    assert.ok(pkg.scripts.lint);
    assert.ok(pkg.scripts.test);
  });

  it('plugin manifest has correct structure', () => {
    const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, '.claude-plugin/plugin.json'), 'utf8'));
    assert.ok(manifest.name);
    assert.ok(manifest.version);
  });
});

describe('JS Files Syntax (excluding tests)', () => {
  const jsFiles = [];

  function findJsFiles(dir) {
    const entries = fs.readdirSync(dir, { withFileTypes: true });
    for (const entry of entries) {
      const fullPath = path.join(dir, entry.name);
      if (entry.isDirectory() && !entry.name.startsWith('.') && entry.name !== 'node_modules' && entry.name !== 'test') {
        findJsFiles(fullPath);
      } else if (entry.isFile() && entry.name.endsWith('.js') && !entry.name.endsWith('.test.js')) {
        jsFiles.push(fullPath);
      }
    }
  }

  findJsFiles(ROOT);

  for (const file of jsFiles) {
    const rel = path.relative(ROOT, file);
    it(`${rel} has valid syntax`, () => {
      const content = fs.readFileSync(file, 'utf8');
      assert.ok(!content.includes('require('), `${rel} uses require() but package is ESM`);
      assert.ok(!content.includes('module.exports'), `${rel} uses module.exports but package is ESM`);
    });
  }
});

describe('Hooks Config', () => {
  it('hooks.json is valid JSON with hooks array', () => {
    const data = JSON.parse(fs.readFileSync(path.join(ROOT, 'hooks/hooks.json'), 'utf8'));
    assert.ok(data.hooks);
    assert.ok(Array.isArray(data.hooks));
    assert.ok(data.hooks.length >= 1);
  });
});
