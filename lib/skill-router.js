/**
 * Skill Router
 * 
 * Classifies incoming intents and routes to the appropriate Jules skill handler.
 * Handles the 5-phase fleet pipeline: analyze → plan → validate → dispatch → merge.
 */

import { join, dirname } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));

export function createSkillRouter(options = {}) {
  const { jules, store } = options;

  async function loadPrompt(name) {
    return `Prompt: ${name}`;
  }

  async function runFleetPipeline(params) {
    const { owner, repo, sourceId, baseBranch = 'main', maxIssues = 10, concurrency = 5, dryRun = false } = params;

    const result = {
      phases: [],
      sessions: [],
      errors: []
    };

    try {
      // Phase 1: Analyze — fetch open issues
      result.phases.push({ name: 'analyze', status: 'running' });
      const issues = await fetchIssues(owner, repo, maxIssues);
      result.phases[result.phases.length - 1].status = 'completed';
      result.phases[result.phases.length - 1].count = issues.length;

      if (issues.length === 0) {
        result.message = 'No open issues found';
        return result;
      }

      // Phase 2: Plan — create Jules planning session
      result.phases.push({ name: 'plan', status: 'running' });
      const planPrompt = buildPlanPrompt(issues, owner, repo);
      const planSession = await jules.createSession({
        sourceId,
        prompt: planPrompt,
        baseBranch,
        autoPr: false,
        requirePlanApproval: true
      });
      result.phases[result.phases.length - 1].status = 'completed';
      result.phases[result.phases.length - 1].sessionId = planSession.id;

      // Phase 3: Validate — check file ownership (handled by Jules internally)
      result.phases.push({ name: 'validate', status: 'completed' });

      if (dryRun) {
        result.phases.push({ name: 'dispatch', status: 'skipped', reason: 'dry-run' });
        result.phases.push({ name: 'merge', status: 'skipped', reason: 'dry-run' });
        result.planSession = planSession;
        return result;
      }

      // Phase 4: Dispatch — spawn parallel agents
      result.phases.push({ name: 'dispatch', status: 'running' });
      const tasks = parseTaskPlan(planSession);
      const chunks = chunkArray(tasks, concurrency);
      for (const chunk of chunks) {
        const batch = await Promise.all(
          chunk.map(task => jules.createSession({
            sourceId,
            prompt: task.prompt,
            baseBranch,
            autoPr: true
          }))
        );
        result.sessions.push(...batch);
        await Promise.all(batch.map(s => store.persistSession(s)));
      }
      result.phases[result.phases.length - 1].status = 'completed';
      result.phases[result.phases.length - 1].dispatched = result.sessions.length;

      // Phase 5: Merge — handled by GitHub Actions or fleet-merge.yml
      result.phases.push({ name: 'merge', status: 'pending', note: 'PRs will be merged by fleet-merge workflow' });

    } catch (err) {
      result.errors.push(err.message);
    }

    return result;
  }

  async function fetchIssues(owner, repo, max) {
    const token = process.env.GITHUB_TOKEN;
    if (!token) throw new Error('GITHUB_TOKEN required for issue fetching');

    const url = `https://api.github.com/repos/${owner}/${repo}/issues?state=open&per_page=${max}`;
    const response = await fetch(url, {
      headers: {
        'Authorization': `token ${token}`,
        'Accept': 'application/vnd.github.v3+json'
      }
    });

    if (!response.ok) {
      throw new Error(`GitHub API error: ${response.status}`);
    }

    const issues = await response.json();
    return issues.filter(i => !i.pull_request); // exclude PRs
  }

  function buildPlanPrompt(issues, owner, repo) {
    const issueList = issues.map(i => 
      `### Issue #${i.number}: ${i.title}\n${i.body || 'No description'}\nLabels: ${(i.labels || []).map(l => l.name).join(', ')}`
    ).join('\n\n');

    return `Analyze the following open GitHub issues for ${owner}/${repo} and create a task plan.

For each issue:
1. Investigate — trace to root cause in the codebase
2. Architect — design solution with implementation details
3. Plan — produce self-contained task prompt

Ensure no two tasks modify the same file (merge conflict avoidance).

Output format: JSON array of tasks with {issueNumber, title, prompt, files} for each.

## Issues

${issueList}`;
  }

  function parseTaskPlan(planSession) {
    // Parse the plan session output for task definitions
    const summary = planSession.summary || planSession.output || '';
    try {
      const jsonMatch = summary.match(/\[[\s\S]*\]/);
      if (jsonMatch) {
        return JSON.parse(jsonMatch[0]);
      }
    } catch {}
    return [{ prompt: summary, issueNumber: 0, title: 'Plan-based task' }];
  }

  function chunkArray(arr, size) {
    const chunks = [];
    for (let i = 0; i < arr.length; i += size) {
      chunks.push(arr.slice(i, i + size));
    }
    return chunks;
  }

  return { runFleetPipeline };
}
