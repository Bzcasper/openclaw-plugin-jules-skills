/**
 * Fleet Analyze
 * 
 * Fetches open GitHub issues and formats them as structured markdown
 * for the Jules planning session.
 */

import { Octokit } from 'octokit';
import { createCachePlugin } from './github/cache-plugin.js';

const MyOctokit = Octokit.plugin(createCachePlugin());
const octokit = new MyOctokit({
  auth: process.env.GITHUB_TOKEN,
});

export async function analyzeIssues(owner, repo, options = {}) {
  const { maxIssues = 30, labels = [], state = 'open' } = options;

  const params = {
    owner,
    repo,
    state,
    per_page: maxIssues
  };

  if (labels.length > 0) {
    params.labels = labels.join(',');
  }

  const { data: issues } = await octokit.rest.issues.list(params);

  const filtered = issues.filter(i => !i.pull_request);

  const markdown = filtered.map(issue => {
    const labelsStr = issue.labels.map(l => l.name).join(', ');
    return `### Issue #${issue.number}: ${issue.title}

**Author:** ${issue.user.login}
**Labels:** ${labelsStr}
**Created:** ${issue.created_at}
**Reactions:** 👍${issue.reactions['+1']} 👎${issue.reactions['-1']} ❤️${issue.reactions.heart}

${issue.body || 'No description provided.'}
`;
  }).join('\n---\n\n');

  return {
    count: filtered.length,
    markdown,
    issues: filtered
  };
}

if (process.argv[1] === import.meta.filename) {
  const [owner, repo] = (process.env.GITHUB_REPOSITORY || '').split('/');
  if (!owner || !repo) {
    console.error('Set GITHUB_REPOSITORY=owner/repo');
    process.exit(1);
  }
  const result = await analyzeIssues(owner, repo);
  console.log(`Found ${result.count} issues`);
  console.log(result.markdown);
}
