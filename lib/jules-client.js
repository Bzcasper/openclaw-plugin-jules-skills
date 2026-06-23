import { getKeyPool } from './key-pool.js';

const JULES_API_BASE = 'https://jules.googleapis.com/v1alpha';

export const SESSION_STATES = {
  QUEUED: 'QUEUED',
  PLANNING: 'PLANNING',
  AWAITING_PLAN_APPROVAL: 'AWAITING_PLAN_APPROVAL',
  AWAITING_USER_FEEDBACK: 'AWAITING_USER_FEEDBACK',
  IN_PROGRESS: 'IN_PROGRESS',
  PAUSED: 'PAUSED',
  FAILED: 'FAILED',
  COMPLETED: 'COMPLETED',
};

export function createJulesClient(options = {}) {
  const keyPool = getKeyPool();
  const forcedKey = options.apiKey || null;

  async function request(path, method = 'GET', body = null) {
    const poolEntry = forcedKey
      ? { id: 'forced', key: forcedKey, label: 'forced' }
      : keyPool.acquire();

    if (!poolEntry) {
      throw new Error('All Jules API keys exhausted. Add more keys or wait for daily reset.');
    }

    const keyId = poolEntry.id;
    try {
      const url = `${JULES_API_BASE}${path}`;
      const headers = {
        'x-goog-api-key': poolEntry.key,
        'Content-Type': 'application/json',
      };

      const config = { method, headers };
      if (body) config.body = JSON.stringify(body);

      const response = await fetch(url, config);

      if (response.status === 429) {
        let retryAfter = null;
        const retryHeader = response.headers.get('Retry-After');
        if (retryHeader) retryAfter = parseInt(retryHeader, 10) * 1000;

        if (!forcedKey) {
          const available = keyPool.markRateLimited(keyId, retryAfter);
          const err = new Error(`Rate limited on key ${poolEntry.label}. ` +
            `Available keys remaining: ${available}`);
          err.code = 429;
          err.keyId = keyId;
          err.availableKeys = available;

          if (available > 0) {
            return request(path, method, body);
          }
          throw err;
        }

        const err = new Error(`Rate limited (429). Retry after ${retryHeader || 60}s`);
        err.code = 429;
        throw err;
      }

      if (!response.ok) {
        const errorText = await response.text();
        const err = new Error(`Jules API error ${response.status}: ${errorText}`);
        err.code = response.status;
        throw err;
      }

      if (response.status === 204) return {};
      return await response.json();
    } finally {
      if (!forcedKey) keyPool.release(keyId);
    }
  }

  function extractPrUrl(session) {
    if (!session?.outputs) return null;
    for (const output of session.outputs) {
      if (output.pullRequest?.url) return output.pullRequest.url;
    }
    return null;
  }

  return {
    listSources: (pageSize = 100) => request(`/sources?pageSize=${pageSize}`).then(d => d.sources || []),
    getSource: (sourceId) => request(`/sources/${sourceId}`),

    async createSession(params) {
      const {
        prompt, title, sourceId, baseBranch = 'main',
        autoPr = true, requirePlanApproval = false,
      } = params;

      const body = { prompt };
      if (title) body.title = title;
      if (requirePlanApproval) body.requirePlanApproval = true;
      if (autoPr) body.automationMode = 'AUTO_CREATE_PR';
      if (sourceId) {
        body.sourceContext = {
          source: sourceId.startsWith('sources/') ? sourceId : `sources/${sourceId}`,
          githubRepoContext: { startingBranch: baseBranch },
        };
      }

      return await request('/sessions', 'POST', body);
    },

    getSession: (sessionId) => request(`/sessions/${sessionId}`),
    listSessions: (params = {}) => {
      const { pageSize = 30, pageToken, archived } = params;
      let path = `/sessions?pageSize=${pageSize}`;
      if (pageToken) path += `&pageToken=${pageToken}`;
      if (archived !== undefined) path += `&archived=${archived}`;
      return request(path);
    },
    deleteSession: (sessionId) => request(`/sessions/${sessionId}`, 'DELETE'),

    listActivities: (sessionId, params = {}) => {
      const { pageSize = 100, createTime } = typeof params === 'number'
        ? { pageSize: params }
        : params;
      let path = `/sessions/${sessionId}/activities?pageSize=${pageSize}`;
      if (createTime) path += `&createTime=${createTime}`;
      return request(path).then(d => d.activities || []);
    },

    sendMessage: (sessionId, prompt) =>
      request(`/sessions/${sessionId}:sendMessage`, 'POST', { prompt }),
    approvePlan: (sessionId) =>
      request(`/sessions/${sessionId}:approvePlan`, 'POST', {}),
    cancelSession: (sessionId) =>
      request(`/sessions/${sessionId}:cancel`, 'POST'),

    extractPrUrl,
  };
}
