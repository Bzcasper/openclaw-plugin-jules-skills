/**
 * Test Dry Run Script
 * 
 * Exercises the issue triage pipeline without dispatching real sessions.
 */

import { analyzeIssues } from './fleet-analyze.js';

async function dryRun() {
  const [owner, repo] = (process.env.GITHUB_REPOSITORY || '').split('/');
  if (!owner || !repo) {
    console.error('Set GITHUB_REPOSITORY=owner/repo');
    process.exit(1);
  }

  console.log(`Dry run: analyzing issues for ${owner}/${repo}...`);
  const result = await analyzeIssues(owner, repo, { maxIssues: 5 });
  console.log(`\nFound ${result.count} issues`);
  console.log('\n--- Analysis Output ---\n');
  console.log(result.markdown);
  console.log('\n--- End ---');
  console.log('\nDry run complete. No sessions were dispatched.');
}

dryRun().catch(console.error);
