/**
 * Fleet Dispatch
 * 
 * Validates file ownership and dispatches parallel Jules sessions
 * for each task in the plan.
 */

import { createJulesClient } from '../../lib/jules-client.js';

const jules = createJulesClient({ apiKey: process.env.JULES_API_KEY });

export async function dispatchFleet(tasks, sourceId, options = {}) {
  const { concurrency = 5, baseBranch = 'main' } = options;

  // Validate file ownership
  console.log('Validating file ownership...');
  const fileMap = new Map();

  for (const task of tasks) {
    const files = task.files || [];
    for (const file of files) {
      if (fileMap.has(file)) {
        const conflict = fileMap.get(file);
        throw new Error(
          `File ownership conflict: "${file}" claimed by both task #${conflict.issueNumber} and task #${task.issueNumber}`
        );
      }
      fileMap.set(file, task.issueNumber);
    }
  }
  console.log(`Ownership validated: ${fileMap.size} files across ${tasks.length} tasks`);

  // Dispatch in parallel chunks
  const sessions = [];
  const chunks = [];
  for (let i = 0; i < tasks.length; i += concurrency) {
    chunks.push(tasks.slice(i, i + concurrency));
  }

  for (let i = 0; i < chunks.length; i++) {
    const chunk = chunks[i];
    console.log(`Dispatching chunk ${i + 1}/${chunks.length} (${chunk.length} tasks)...`);

    const batch = await Promise.all(
      chunk.map(task => jules.createSession({
        sourceId,
        prompt: task.prompt,
        baseBranch,
        autoPr: true
      }))
    );

    sessions.push(...batch);
  }

  console.log(`Dispatched ${sessions.length} sessions`);
  return sessions;
}

if (process.argv[1] === import.meta.filename) {
  const tasksFile = process.argv[2];
  const sourceId = process.argv[3];
  if (!tasksFile || !sourceId) {
    console.error('Usage: node fleet-dispatch.js <tasks.json> <sourceId>');
    process.exit(1);
  }

  const { readFile } = await import('fs/promises');
  const tasks = JSON.parse(await readFile(tasksFile, 'utf-8'));
  const sessions = await dispatchFleet(tasks, sourceId);
  console.log(JSON.stringify(sessions, null, 2));
}
