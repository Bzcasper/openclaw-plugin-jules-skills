/**
 * AGENTS.md Generator
 * 
 * Auto-generates AGENTS.md files for repositories based on
 * codebase analysis. Jules reads AGENTS.md to understand
 * project structure, tools, and conventions.
 * 
 * Ref: Jules docs - AGENTS.md support
 */

export function createAgentsMdGenerator() {
  /**
   * Generate AGENTS.md content from repository analysis.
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
      conventions = {}
    } = analysis;

    const sections = [];

    // Header
    sections.push(`# ${repoName || 'Project'} — Agent Instructions\n`);
    if (description) {
      sections.push(`${description}\n`);
    }

    // Project type
    sections.push(`## Project Type`);
    if (language) sections.push(`- **Language:** ${language}`);
    if (framework) sections.push(`- **Framework:** ${framework}`);
    sections.push('');

    // Common commands
    sections.push(`## Common Commands`);
    if (buildCommand) sections.push(`- **Build:** \`${buildCommand}\``);
    if (testCommand) sections.push(`- **Test:** \`${testCommand}\``);
    if (lintCommand) sections.push(`- **Lint:** \`${lintCommand}\``);
    for (const [name, cmd] of Object.entries(scripts)) {
      if (!['build', 'test', 'lint'].includes(name)) {
        sections.push(`- **${name}:** \`${cmd}\``);
      }
    }
    sections.push('');

    // Dependencies
    if (Object.keys(dependencies).length > 0) {
      sections.push(`## Key Dependencies`);
      for (const [pkg, version] of Object.entries(dependencies)) {
        sections.push(`- \`${pkg}\`: ${version}`);
      }
      sections.push('');
    }

    // Directory structure
    if (Object.keys(directoryStructure).length > 0) {
      sections.push(`## Directory Structure`);
      sections.push('```');
      for (const [path, description] of Object.entries(directoryStructure)) {
        sections.push(`${path}/ — ${description}`);
      }
      sections.push('```\n');
    }

    // Conventions
    if (Object.keys(conventions).length > 0) {
      sections.push(`## Conventions`);
      for (const [key, value] of Object.entries(conventions)) {
        sections.push(`- **${key}:** ${value}`);
      }
      sections.push('');
    }

    // Agent-specific instructions
    sections.push(`## Agent Instructions`);
    sections.push(`- Read existing code before writing new code`);
    sections.push(`- Follow existing patterns and conventions`);
    sections.push(`- Run tests before submitting changes`);
    sections.push(`- Keep changes minimal and focused`);
    sections.push(`- Document any new public APIs`);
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

    return generate({
      repoName,
      language: 'JavaScript/TypeScript',
      framework,
      scripts,
      dependencies: { ...deps, ...devDeps },
      testCommand: scripts.test,
      lintCommand: scripts.lint || scripts['eslint'],
      buildCommand: scripts.build
    });
  }

  /**
   * Generate from repository file listing.
   */
  function fromFileList(files, repoName) {
    const structure = {};
    const topLevel = new Set();

    for (const file of files) {
      const parts = file.split('/');
      if (parts.length > 1) {
        topLevel.add(parts[0]);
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
      'assets': 'Static assets'
    };

    for (const dir of topLevel) {
      structure[dir] = descriptions[dir] || 'Directory';
    }

    return generate({ repoName, directoryStructure: structure });
  }

  return { generate, fromPackageJson, fromFileList };
}
