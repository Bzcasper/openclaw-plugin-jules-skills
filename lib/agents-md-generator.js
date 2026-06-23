/**
 * AGENTS.md Generator
 *
 * Auto-generates AGENTS.md files for repositories based on
 * codebase analysis. Jules reads AGENTS.md from the repo root
 * to understand project structure, tools, and conventions.
 *
 * Supports nested AGENTS.md (closest file wins per directory).
 * Ref: Jules docs - AGENTS.md support
 */

export function createAgentsMdGenerator() {
  /**
   * Generate AGENTS.md content from repository analysis.
   * Produces Jules-compatible format with specific sections.
   */
  function generate(analysis) {
    const {
      repoName,
      description,
      language,
      framework,
      scripts = {},
      dependencies = {},
      testCommand,
      lintCommand,
      buildCommand,
      directoryStructure = {},
      conventions = {},
      filePatterns = {},
      environment = {},
    } = analysis;

    const sections = [];

    // Header — Jules expects this format
    sections.push(`# AGENTS.md\n`);

    if (description) {
      sections.push(`${description}\n`);
    }

    // Project Overview
    sections.push(`## Project Overview`);
    if (repoName) sections.push(`- **Repository:** ${repoName}`);
    if (language) sections.push(`- **Language:** ${language}`);
    if (framework) sections.push(`- **Framework:** ${framework}`);
    sections.push('');

    // Build & Test Commands — Jules needs these to run things
    sections.push(`## Commands`);
    if (buildCommand) sections.push(`- Build: \`${buildCommand}\``);
    if (testCommand) sections.push(`- Test: \`${testCommand}\``);
    if (lintCommand) sections.push(`- Lint: \`${lintCommand}\``);
    for (const [name, cmd] of Object.entries(scripts)) {
      if (!['build', 'test', 'lint', 'start', 'dev'].includes(name)) {
        sections.push(`- ${name}: \`${cmd}\``);
      }
    }
    sections.push('');

    // File Patterns — helps Jules find files quickly
    if (Object.keys(filePatterns).length > 0) {
      sections.push(`## File Patterns`);
      for (const [pattern, description] of Object.entries(filePatterns)) {
        sections.push(`- \`${pattern}\` — ${description}`);
      }
      sections.push('');
    }

    // Directory Structure
    if (Object.keys(directoryStructure).length > 0) {
      sections.push(`## Directory Structure`);
      sections.push('```');
      for (const [path, desc] of Object.entries(directoryStructure)) {
        sections.push(`${path}/ — ${desc}`);
      }
      sections.push('```\n');
    }

    // Environment Variables
    if (Object.keys(environment).length > 0) {
      sections.push(`## Environment Variables`);
      for (const [key, desc] of Object.entries(environment)) {
        sections.push(`- \`${key}\` — ${desc}`);
      }
      sections.push('');
    }

    // Key Dependencies
    if (Object.keys(dependencies).length > 0) {
      sections.push(`## Key Dependencies`);
      for (const [pkg, version] of Object.entries(dependencies)) {
        sections.push(`- \`${pkg}\`: ${version}`);
      }
      sections.push('');
    }

    // Coding Conventions
    if (Object.keys(conventions).length > 0) {
      sections.push(`## Conventions`);
      for (const [key, value] of Object.entries(conventions)) {
        sections.push(`- **${key}:** ${value}`);
      }
      sections.push('');
    }

    // Agent Instructions — critical for Jules behavior
    sections.push(`## Agent Instructions`);
    sections.push(`- Read existing code before writing new code`);
    sections.push(`- Follow existing patterns and conventions in this codebase`);
    sections.push(`- Run \`${testCommand || 'tests'}\` before submitting changes`);
    if (lintCommand) sections.push(`- Run \`${lintCommand}\` and fix any issues`);
    sections.push(`- Keep changes minimal and focused on the task`);
    sections.push(`- Do not introduce new dependencies without explicit approval`);
    sections.push(`- Document any new public APIs or exported functions`);
    sections.push(`- Check for existing tests that may need updating`);
    sections.push('');

    return sections.join('\n');
  }

  /**
   * Generate from package.json analysis.
   */
  function fromPackageJson(packageJson, repoName) {
    const scripts = packageJson.scripts || {};
    const deps = packageJson.dependencies || {};
    const devDeps = packageJson.devDependencies || {};

    let framework = 'Node.js';
    if (deps.next) framework = 'Next.js';
    else if (deps.react) framework = 'React';
    else if (deps.vue) framework = 'Vue.js';
    else if (deps.svelte) framework = 'Svelte';
    else if (deps.express) framework = 'Express';
    else if (deps.fastify) framework = 'Fastify';

    // Detect TypeScript
    const isTypeScript = deps.typescript || devDeps.typescript || devDeps['@types/node'];

    // Detect test framework
    let testCommand = scripts.test;
    if (!testCommand) {
      if (devDeps.jest) testCommand = 'npx jest';
      else if (devDeps.vitest) testCommand = 'npx vitest run';
      else if (devDeps.mocha) testCommand = 'npx mocha';
    }

    const conventions = {};
    if (isTypeScript) {
      conventions['TypeScript'] = 'Strict mode preferred; check tsconfig.json';
    }
    if (deps.prettier || devDeps.prettier) {
      conventions['Formatting'] = 'Use Prettier for code formatting';
    }
    if (devDeps.eslint) {
      conventions['Linting'] = 'Follow ESLint rules in .eslintrc';
    }

    return generate({
      repoName,
      language: isTypeScript ? 'TypeScript' : 'JavaScript',
      framework,
      scripts,
      dependencies: { ...deps, ...devDeps },
      testCommand,
      lintCommand: scripts.lint || scripts['eslint'],
      buildCommand: scripts.build,
      conventions,
      filePatterns: {
        'src/**/*.{ts,tsx,js,jsx}': 'Source code',
        'test/**/*.{test,spec}.{ts,js}': 'Test files',
        '*.config.{js,ts,json}': 'Configuration files',
      },
    });
  }

  /**
   * Generate from repository file listing.
   */
  function fromFileList(files, repoName) {
    const structure = {};
    const topLevel = new Set();
    const fileTypes = {};

    for (const file of files) {
      const parts = file.split('/');
      if (parts.length > 1) {
        topLevel.add(parts[0]);
      }
      const ext = file.split('.').pop();
      if (ext && !file.startsWith('.')) {
        fileTypes[ext] = (fileTypes[ext] || 0) + 1;
      }
    }

    const descriptions = {
      'src': 'Source code',
      'lib': 'Library code',
      'tests': 'Test files',
      'test': 'Test files',
      '__tests__': 'Test files',
      'docs': 'Documentation',
      'scripts': 'Build and utility scripts',
      'config': 'Configuration files',
      '.github': 'GitHub Actions workflows',
      'prisma': 'Database schema',
      'migrations': 'Database migrations',
      'public': 'Static assets',
      'pages': 'Page components (Next.js)',
      'app': 'App directory (Next.js App Router)',
      'components': 'React components',
      'utils': 'Utility functions',
      'hooks': 'Custom React hooks',
      'api': 'API routes',
      'styles': 'CSS/style files',
      'assets': 'Static assets',
    };

    for (const dir of topLevel) {
      structure[dir] = descriptions[dir] || 'Directory';
    }

    // Detect language from file extensions
    let language = 'Unknown';
    if (fileTypes.ts || fileTypes.tsx) language = 'TypeScript';
    else if (fileTypes.js || fileTypes.jsx) language = 'JavaScript';
    else if (fileTypes.py) language = 'Python';
    else if (fileTypes.rs) language = 'Rust';
    else if (fileTypes.go) language = 'Go';
    else if (fileTypes.java) language = 'Java';
    else if (fileTypes.rb) language = 'Ruby';

    return generate({ repoName, language, directoryStructure: structure });
  }

  return { generate, fromPackageJson, fromFileList };
}
