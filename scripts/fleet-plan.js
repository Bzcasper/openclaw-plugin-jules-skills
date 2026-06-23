/**
 * Fleet Plan
 * 
 * Creates a Jules planning session that analyzes issues and
 * produces a task plan with file ownership matrix.
 */

import { createJulesClient } from '../../lib/jules-client.js';
import { analyzeIssues } from './fleet-analyze.js';

const jules = createJulesClient({ apiKey: process.env.JULES_API_KEY });

export async function planTasks(owner, repo, sourceId, options = {}) {
  const { maxIssues = 10, baseBranch = 'main' } = options;

  // Phase 1: Analyze
  console.log('Phase 1: Analyzing issues...');
  const analysis = await analyzeIssues(owner, repo, { maxIssues });
  console.log(`Found ${analysis.count} issues`);

  if (analysis.count === 0) {
    return { tasks: [], message: 'No issues to process' };
  }

  // Phase 2: Plan
  console.log('Phase 2: Creating planning session...');
  const planPrompt = `Analyze the following GitHub issues for ${owner}/${repo} and create a task plan.

For each issue:
1. Investigate — trace to root cause in the codebase, reference specific files and functions
2. Architect — design concrete solution with implementation details
3. Plan — produce a self-contained task prompt

CRITICAL: Ensure no two tasks modify the same file. Output a JSON array:
[
  {
    "issueNumber": 123,
    "title": "Fix login bug",
    "prompt": "Detailed task description...",
    "files": ["src/auth.js", "tests/auth.test.js"]
  }
]

## Issues

${analysis.markdown}`;

  const session = await jules.createSession({
    sourceId,
    prompt: planPrompt,
    baseBranch,
    autoPr: false,
    requirePlanApproval: true
  });

  console.log(`Planning session created: ${session.id}`);
  console.log('Waiting for plan completion...');

  // Poll for completion
  let attempts = 0;
  while (attempts < 60) {
    const status = await jules.getSession(session.id);
    if (status.state === 'COMPLETED') {
      console.log('Plan completed');
      return parsePlanOutput(status);
    }
    if (status.state === 'FAILED') {
      throw new Error(`Planning session failed: ${status.error}`);
    }
    await new Promise(r => setTimeout(r, 10000));
    attempts++;
  }

  throw new Error('Planning session timed out');
}

function parsePlanOutput(session) {
  const output = session.summary || session.output || '';
  try {
    const jsonMatch = output.match(/\[[\s\S]*\]/);
    if (jsonMatch) {
      const tasks = JSON.parse(jsonMatch[0]);
      return { tasks, sessionId: session.id };
    }
  } catch {}
  return { tasks: [{ prompt: output, issueNumber: 0, title: 'Plan-based task' }], sessionId: session.id };
}

if (process.argv[1] === import.meta.filename) {
  const [owner, repo] = (process.env.GITHUB_REPOSITORY || '').split('/');
  const sourceId = process.argv[2];
  if (!owner || !repo || !sourceId) {
    console.error('Usage: node fleet-plan.js <sourceId>');
    process.exit(1);
  }
  const result = await planTasks(owner, repo, sourceId);
  console.log(`Planned ${result.tasks.length} tasks`);
}
