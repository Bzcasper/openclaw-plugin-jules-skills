/**
 * Repoless Serverless Executor
 * 
 * Uses Jules as a serverless compute backend - spawn ephemeral
 * cloud dev environments with Node, Python, Rust, Bun preloaded.
 * No GitHub repo required.
 * 
 * Ref: Jules API repoless sessions, generatedFiles, changeSet
 */

const JULES_API_BASE = 'https://jules.googleapis.com/v1alpha';

export function createRepolessExecutor(options = {}) {
  const { apiKey } = options;

  async function request(path, method = 'GET', body = null) {
    if (!apiKey) throw new Error('JULES_API_KEY required');

    const url = `${JULES_API_BASE}${path}`;
    const headers = {
      'x-goog-api-key': apiKey,
      'Content-Type': 'application/json'
    };
    const config = { method, headers };
    if (body) config.body = JSON.stringify(body);

    const response = await fetch(url, config);
    if (!response.ok) {
      const err = await response.text();
      throw new Error(`Jules API error ${response.status}: ${err}`);
    }
    if (response.status === 204) return {};
    return response.json();
  }

  /**
   * Execute a repoless task — acts as a serverless function.
   * The Jules VM has Node, Python, Rust, Bun preloaded.
   * Context is passed entirely through the prompt.
   */
  async function execute(prompt, options = {}) {
    const { title, pollIntervalMs = 5000, timeoutMs = 600000 } = options;

    // Create repoless session (no sourceContext)
    const body = { prompt };
    if (title) body.title = title;

    const session = await request('/sessions', 'POST', body);
    const sessionId = session.id;

    // Poll for completion with retry for 404 propagation delay
    const start = Date.now();
    let lastState = null;
    let stateChangedAt = Date.now();
    const staleThresholdMs = 30 * 60 * 1000; // 30 minutes

    while (Date.now() - start < timeoutMs) {
      let status;
      let retries = 0;
      const maxRetries = 5;

      // Retry on 404 — session data may not have propagated yet
      while (retries < maxRetries) {
        try {
          status = await request(`/sessions/${sessionId}`);
          break;
        } catch (err) {
          if (err.code === 404 && retries < maxRetries - 1) {
            retries++;
            await new Promise(r => setTimeout(r, 1000 * retries));
            continue;
          }
          throw err;
        }
      }

      if (!status) {
        return { sessionId, state: 'timeout', durationMs: Date.now() - start, error: 'Session not found after retries' };
      }

      // Track state changes for stale detection
      if (status.state !== lastState) {
        lastState = status.state;
        stateChangedAt = Date.now();
      }

      if (status.state === 'COMPLETED') {
        const result = {
          sessionId,
          state: 'completed',
          url: status.url,
          outputs: status.outputs || [],
          generatedFiles: status.generatedFiles || [],
          durationMs: Date.now() - start
        };

        // Extract file contents and git patch metadata from outputs
        if (status.outputs) {
          for (const output of status.outputs) {
            if (output.changeSet?.gitPatch?.unidiffPatch) {
              result.diff = output.changeSet.gitPatch.unidiffPatch;
              result.suggestedCommit = output.changeSet.gitPatch.suggestedCommitMessage;
              result.baseCommitId = output.changeSet.gitPatch.baseCommitId;
            }
          }
        }

        return result;
      }

      if (status.state === 'FAILED') {
        return {
          sessionId,
          state: 'failed',
          url: status.url,
          durationMs: Date.now() - start,
          error: status.outputs?.[0]?.error || 'Session failed'
        };
      }

      // Detect stale sessions stuck in IN_PROGRESS
      if (status.state === 'IN_PROGRESS' && (Date.now() - stateChangedAt) > staleThresholdMs) {
        return {
          sessionId,
          state: 'timeout',
          url: status.url,
          durationMs: Date.now() - start,
          error: `Session stuck in ${status.state} for ${Math.round((Date.now() - stateChangedAt) / 60000)} minutes`
        };
      }

      await new Promise(r => setTimeout(r, pollIntervalMs));
    }

    return {
      sessionId,
      state: 'timeout',
      durationMs: Date.now() - start
    };
  }

  /**
   * Execute multiple repoless tasks in parallel.
   */
  async function executeBatch(tasks, options = {}) {
    const { concurrency = 4, pollIntervalMs = 5000, timeoutMs = 600000 } = options;
    const results = [];

    for (let i = 0; i < tasks.length; i += concurrency) {
      const chunk = tasks.slice(i, i + concurrency);
      const batch = await Promise.all(
        chunk.map(task => execute(typeof task === 'string' ? task : task.prompt, {
          title: task.title,
          pollIntervalMs,
          timeoutMs
        }))
      );
      results.push(...batch);
    }

    return results;
  }

  /**
   * Quick execute — fire and forget, just get the result.
   */
  async function quickExec(prompt) {
    const result = await execute(prompt, { pollIntervalMs: 3000, timeoutMs: 300000 });
    if (result.state === 'completed' && result.generatedFiles?.length > 0) {
      return result.generatedFiles.map(f => ({
        path: f.path,
        content: f.content,
        changeType: f.changeType
      }));
    }
    return result;
  }

  return { execute, executeBatch, quickExec };
}
