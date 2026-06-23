/**
 * GitHub Issue Fetching
 * 
 * Fetches issues from the GitHub API with optional filtering.
 */

import { Octokit } from 'octokit';

export function createIssueClient(options = {}) {
  const octokit = new Octokit({ auth: process.env.GITHUB_TOKEN });

  return {
    async listOpen(owner, repo, options = {}) {
      const { max = 30, labels = [], milestone = null } = options;
      const params = { owner, repo, state: 'open', per_page: max };
      if (labels.length) params.labels = labels.join(',');
      if (milestone) params.milestone = milestone;

      const { data } = await octokit.rest.issues.list(params);
      return data.filter(i => !i.pull_request);
    },

    async get(owner, repo, issueNumber) {
      const { data } = await octokit.rest.issues.get({ owner, repo, issue_number: issueNumber });
      return data;
    },

    async addLabel(owner, repo, issueNumber, labels) {
      await octokit.rest.issues.addLabels({ owner, repo, issue_number: issueNumber, labels });
    }
  };
}
