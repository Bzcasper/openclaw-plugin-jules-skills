/**
 * Fleet Merge
 * 
 * Processes Jules-generated PRs sequentially, waiting for CI
 * and squash-merging when ready.
 */

import { Octokit } from 'octokit';

const octokit = new Octokit({ auth: process.env.GITHUB_TOKEN });

export async function mergeFleetPRs(owner, repo, sessionIds, options = {}) {
  const { maxWaitMs = 600000, pollIntervalMs = 30000, baseBranch = 'main' } = options;

  // Find PRs matching Jules author
  const { data: prs } = await octokit.rest.pulls.list({
    owner,
    repo,
    state: 'open',
    head: 'jules[bot]'
  });

  console.log(`Found ${prs.length} open Jules PRs`);

  const results = [];

  for (const pr of prs) {
    console.log(`\nProcessing PR #${pr.number}: ${pr.title}`);

    try {
      // Update branch
      console.log('  Updating branch...');
      await octokit.rest.pulls.updateBranch({
        owner,
        repo,
        pull_number: pr.number
      });
    } catch (err) {
      if (err.status === 405 && err.message.includes('merge conflict')) {
        console.log('  ⚠ Merge conflict detected — skipping');
        results.push({ pr: pr.number, status: 'conflict', url: pr.html_url });
        continue;
      }
      throw err;
    }

    // Wait for CI
    console.log('  Waiting for CI checks...');
    const ciPassed = await waitForCI(owner, repo, pr.head.sha, maxWaitMs, pollIntervalMs);
    if (!ciPassed) {
      console.log('  ✗ CI checks failed or timed out');
      results.push({ pr: pr.number, status: 'ci-failed', url: pr.html_url });
      continue;
    }

    // Squash merge
    console.log('  Merging...');
    await octokit.rest.pulls.merge({
      owner,
      repo,
      pull_number: pr.number,
      merge_method: 'squash'
    });

    console.log('  ✓ Merged');
    results.push({ pr: pr.number, status: 'merged', url: pr.html_url });
  }

  return results;
}

async function waitForCI(owner, repo, sha, maxWaitMs, pollIntervalMs) {
  const start = Date.now();

  while (Date.now() - start < maxWaitMs) {
    const { data: checks } = await octokit.rest.checks.listForRef({
      owner,
      repo,
      ref: sha
    });

    const allCompleted = checks.check_runs.every(c => c.status === 'completed');
    if (allCompleted) {
      const allPassed = checks.check_runs.every(c => 
        c.conclusion === 'success' || c.conclusion === 'neutral'
      );
      return allPassed;
    }

    await new Promise(r => setTimeout(r, pollIntervalMs));
  }

  return false;
}

if (process.argv[1] === import.meta.filename) {
  const [owner, repo] = (process.env.GITHUB_REPOSITORY || '').split('/');
  if (!owner || !repo) {
    console.error('Set GITHUB_REPOSITORY=owner/repo');
    process.exit(1);
  }
  const results = await mergeFleetPRs(owner, repo, []);
  console.log('\nMerge results:', JSON.stringify(results, null, 2));
}
