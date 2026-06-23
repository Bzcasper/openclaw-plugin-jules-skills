/**
 * Prompt Templates
 * 
 * Pre-configured prompts for common Jules tasks.
 * Based on @google/jules-mcp jules_build_session_prompt patterns.
 */

const TEMPLATES = {
  'bug-fix': {
    name: 'Bug Fix',
    description: 'Diagnose and fix a bug',
    category: 'development',
    build: (p) => `Investigate and fix the following bug:\n\n**Bug:** ${p.description}\n\n**Context:** ${p.context || 'None'}\n\n**Steps:**\n1. Reproduce the issue\n2. Identify root cause\n3. Implement minimal fix\n4. Add regression tests\n5. Verify fix works\n\nKeep changes under 100 lines. Don't change public APIs.`
  },
  'bug-fix-issue': {
    name: 'Fix GitHub Issue',
    description: 'Fix a specific GitHub issue',
    category: 'development',
    build: (p) => `Fix GitHub issue #${p.issueNumber}: ${p.title}\n\n**Description:** ${p.body || 'See issue'}\n\n1. Read the issue carefully\n2. Investigate codebase\n3. Implement fix\n4. Add regression tests\n5. Update docs if needed`
  },
  'add-tests': {
    name: 'Add Tests',
    description: 'Add test coverage for a module',
    category: 'testing',
    build: (p) => `Add comprehensive tests for: ${p.target}\n\n**File:** ${p.file || 'Auto-detect'}\n\n- Test all public functions\n- Cover edge cases and errors\n- Happy path + failure scenarios\n- Use existing test framework\n- Aim for >90% coverage`
  },
  'test-coverage': {
    name: 'Improve Test Coverage',
    description: 'Find and fill coverage gaps',
    category: 'testing',
    build: (p) => `Analyze test coverage and fill gaps.\n\n**Target:** ${p.target || 90}%\n**Scope:** ${p.scope || 'Entire project'}\n\n1. Run tests with coverage\n2. Find uncovered code\n3. Write tests for gaps\n4. Re-run to verify\n5. Report final numbers`
  },
  'refactor': {
    name: 'Refactor Code',
    description: 'Refactor for better structure',
    category: 'refactoring',
    build: (p) => `Refactor: ${p.target}\n\n**Issues:** ${p.issues || 'Improve readability'}\n\n**Goals:** ${p.goals || 'Better structure, reduced complexity'}\n\n- All tests must pass\n- No public API changes\n- Same behavior\n- Document internal changes`
  },
  'optimize': {
    name: 'Performance Optimization',
    description: 'Optimize performance',
    category: 'performance',
    build: (p) => `Optimize performance of: ${p.target}\n\n**Goal:** ${p.goal || 'Reduce latency by 50%'}\n\n1. Profile current perf\n2. Find bottlenecks\n3. Implement optimizations\n4. Benchmark before/after\n5. Only submit if improvement`
  },
  'add-docs': {
    name: 'Add Documentation',
    description: 'Add or improve docs',
    category: 'documentation',
    build: (p) => `Add documentation for: ${p.target}\n\n**Type:** ${p.type || 'JSDoc/TSDoc'}\n\n- Document all public APIs\n- Include usage examples\n- Parameter descriptions\n- Return values\n- Side effects and async behavior`
  },
  'security-audit': {
    name: 'Security Audit',
    description: 'Scan for vulnerabilities',
    category: 'security',
    build: (p) => `Security audit: ${p.scope || 'Entire project'}\n\n**Check for:**\n- Hardcoded secrets\n- SQL/command injection\n- XSS/CSRF\n- Missing input validation\n- Insecure deps (npm audit)\n\nFix critical issues first. Keep changes under 100 lines.`
  },
  'update-deps': {
    name: 'Update Dependencies',
    description: 'Update outdated deps safely',
    category: 'maintenance',
    build: (p) => `Update outdated dependencies.\n\n**Scope:** ${p.scope || 'All dependencies'}\n\n1. Run npm outdated\n2. Update to latest stable\n3. Run tests after each\n4. Fix any breaking changes\n5. Update lockfile`
  },
  'migrate': {
    name: 'Code Migration',
    description: 'Migrate code to new framework/version',
    category: 'migration',
    build: (p) => `Migrate: ${p.target}\n\n**From:** ${p.from}\n**To:** ${p.to}\n\n1. Understand both APIs\n2. Create migration plan\n3. Update imports/syntax\n4. Run tests\n5. Fix any failures`
  },
  'review': {
    name: 'Code Review',
    description: 'Review code and suggest improvements',
    category: 'review',
    build: (p) => `Review the following code for quality and issues:\n\n${p.code || 'See files in the repo'}\n\n**Focus on:**\n- Bugs and edge cases\n- Performance issues\n- Security concerns\n- Code style consistency\n- Missing error handling\n\nProvide specific, actionable suggestions.`
  },
  'quick-task': {
    name: 'Quick Task',
    description: 'Simple focused task',
    category: 'general',
    build: (p) => p.prompt || p.task
  }
};

export function createPromptTemplates() {
  function list() {
    return Object.entries(TEMPLATES).map(([id, t]) => ({
      id,
      name: t.name,
      description: t.description,
      category: t.category
    }));
  }

  function get(templateId) {
    return TEMPLATES[templateId] || null;
  }

  function build(templateId, params) {
    const template = TEMPLATES[templateId];
    if (!template) throw new Error(`Template not found: ${templateId}`);
    return template.build(params);
  }

  function listByCategory(category) {
    return Object.entries(TEMPLATES)
      .filter(([_, t]) => t.category === category)
      .map(([id, t]) => ({ id, name: t.name, description: t.description }));
  }

  return { list, get, build, listByCategory, TEMPLATES };
}
