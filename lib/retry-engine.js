/**
 * Auto-Retry Engine
 * 
 * Automatically retries failed Jules sessions with exponential
 * backoff. Tracks retry history and provides detailed failure reports.
 */

export function createRetryEngine(julesClient, options = {}) {
  const { maxRetries = 3, baseDelayMs = 5000, maxDelayMs = 60000 } = options;
  const retryHistory = new Map();

  function getDelay(attempt) {
    const delay = baseDelayMs * Math.pow(2, attempt);
    return Math.min(delay, maxDelayMs);
  }

  /**
   * Create a session with automatic retry on failure.
   */
  async function createWithRetry(params, options = {}) {
    const { onRetry, onProgress } = options;
    const sessionId = `retry-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

    const history = {
      sessionId,
      params,
      attempts: [],
      startTime: new Date().toISOString()
    };

    for (let attempt = 0; attempt <= maxRetries; attempt++) {
      try {
        if (onProgress) onProgress({ attempt, maxRetries, status: 'creating' });

        const session = await julesClient.createSession(params);
        history.attempts.push({
          attempt,
          sessionId: session.id,
          status: 'created',
          time: new Date().toISOString()
        });

        // Poll for completion
        const result = await pollSession(session.id, history, onProgress);

        if (result.state === 'COMPLETED') {
          history.endTime = new Date().toISOString();
          history.status = 'completed';
          history.finalSessionId = session.id;
          retryHistory.set(sessionId, history);
          return { ...result, retryHistory: history };
        }

        // Session failed — prepare retry
        history.attempts[history.attempts.length - 1].status = 'failed';
        history.attempts[history.attempts.length - 1].error = result.error;

        if (attempt < maxRetries) {
          const delay = getDelay(attempt);
          if (onRetry) onRetry({ attempt, nextAttempt: attempt + 1, delay, error: result.error });
          if (onProgress) onProgress({ attempt, maxRetries, status: 'retrying', delay });
          await new Promise(r => setTimeout(r, delay));
        }
      } catch (err) {
        history.attempts.push({
          attempt,
          status: 'error',
          error: err.message,
          time: new Date().toISOString()
        });

        if (attempt < maxRetries) {
          const delay = getDelay(attempt);
          if (onRetry) onRetry({ attempt, nextAttempt: attempt + 1, delay, error: err.message });
          await new Promise(r => setTimeout(r, delay));
        }
      }
    }

    history.endTime = new Date().toISOString();
    history.status = 'exhausted';
    retryHistory.set(sessionId, history);

    return {
      state: 'failed',
      error: `All ${maxRetries + 1} attempts failed`,
      retryHistory: history
    };
  }

  async function pollSession(sessionId, history, onProgress) {
    const pollInterval = 5000;
    const timeout = 600000;
    const start = Date.now();

    while (Date.now() - start < timeout) {
      const session = await julesClient.getSession(sessionId);

      if (session.state === 'COMPLETED') {
        return { state: 'COMPLETED', session };
      }

      if (session.state === 'FAILED') {
        return {
          state: 'FAILED',
          error: session.outputs?.[0]?.error || 'Session failed',
          session
        };
      }

      if (onProgress) {
        onProgress({
          sessionId,
          state: session.state,
          elapsed: Date.now() - start
        });
      }

      await new Promise(r => setTimeout(r, pollInterval));
    }

    return { state: 'FAILED', error: 'Session timed out' };
  }

  /**
   * Retry a specific session by ID.
   */
  async function retrySession(sessionId, params, options = {}) {
    // Get original session info
    const original = await julesClient.getSession(sessionId);
    const retryParams = {
      ...params,
      prompt: params.prompt || original.prompt,
      sourceId: params.sourceId || original.sourceContext?.source,
      baseBranch: params.baseBranch || original.sourceContext?.githubRepoContext?.startingBranch
    };

    return createWithRetry(retryParams, options);
  }

  /**
   * Get retry history for a session.
   */
  function getHistory(sessionId) {
    return retryHistory.get(sessionId);
  }

  /**
   * Get all retry histories.
   */
  function getAllHistories() {
    return Array.from(retryHistory.values());
  }

  return { createWithRetry, retrySession, getHistory, getAllHistories };
}
