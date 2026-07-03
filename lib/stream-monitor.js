/**
 * Streaming Session Monitor
 * 
 * Polls Jules activities endpoint with timestamp-based filtering
 * for efficient incremental updates. Provides an async iterator
 * interface for real-time session observation.
 * 
 * Ref: Jules API activities with createTime range cursors
 */

const JULES_API_BASE = 'https://jules.googleapis.com/v1alpha';

export function createStreamMonitor(options = {}) {
  const { apiKey, pollingIntervalMs = 5000 } = options;

  const activeStreams = new Map();

  async function fetchActivitiesSince(sessionId, since) {
    if (!apiKey) throw new Error('JULES_API_KEY required');

    let url = `${JULES_API_BASE}/sessions/${sessionId}/activities?pageSize=100`;
    if (since) url += `&createTime=${since}`;

    const response = await fetch(url, {
      headers: { 'x-goog-api-key': apiKey, 'Content-Type': 'application/json' }
    });

    if (!response.ok) throw new Error(`Activities fetch failed: ${response.status}`);
    const data = await response.json();
    return data.activities || [];
  }

  async function* streamSession(sessionId, options = {}) {
    const { excludeOrigin, includeArtifacts = true } = options;
    let lastTimestamp = null;
    let done = false;

    const stream = {
      sessionId,
      startedAt: new Date().toISOString(),
      activities: [],
      cancel: () => { done = true; }
    };

    activeStreams.set(sessionId, stream);

    try {
      while (!done) {
        const activities = await fetchActivitiesSince(sessionId, lastTimestamp);

        for (const activity of activities) {
          // Filter by originator if specified
          if (excludeOrigin && activity.originator === excludeOrigin) continue;

          // Enrich with parsed artifacts
          if (includeArtifacts && activity.artifacts) {
            activity._parsedArtifacts = activity.artifacts.map(parseArtifact);
          }

          stream.activities.push(activity);
          yield activity;

          // Check for terminal states
          if (activity.sessionCompleted || activity.sessionFailed) {
            done = true;
            break;
          }

          lastTimestamp = activity.createTime;
        }

        if (!done) {
          await new Promise(r => setTimeout(r, pollingIntervalMs));
        }
      }
    } finally {
      activeStreams.delete(sessionId);
    }
  }

  function parseArtifact(artifact) {
    if (artifact.changeSet) {
      const patch = artifact.changeSet.gitPatch?.unidiffPatch || '';
      const files = parseUnifiedDiff(patch);
      return {
        type: 'changeSet',
        source: artifact.changeSet.source,
        files,
        totalAdditions: files.reduce((s, f) => s + f.additions, 0),
        totalDeletions: files.reduce((s, f) => s + f.deletions, 0),
        suggestedCommit: artifact.changeSet.gitPatch?.suggestedCommitMessage,
        baseCommitId: artifact.changeSet.gitPatch?.baseCommitId
      };
    }
    if (artifact.bashOutput) {
      return {
        type: 'bashOutput',
        command: artifact.bashOutput.command,
        output: artifact.bashOutput.output,
        exitCode: artifact.bashOutput.exitCode,
        success: artifact.bashOutput.exitCode === 0
      };
    }
    if (artifact.media) {
      return {
        type: 'media',
        mimeType: artifact.media.mimeType,
        dataLength: artifact.media.data?.length || 0,
        isImage: artifact.media.mimeType?.startsWith('image/')
      };
    }
    return { type: 'unknown' };
  }

  function parseUnifiedDiff(patch) {
    const files = [];
    const fileRegex = /^diff --git a\/(.+?) b\/(.+?)$/gm;
    let match;

    while ((match = fileRegex.exec(patch)) !== null) {
      const path = match[2];
      const fileSection = patch.substring(match.index);
      const additions = (fileSection.match(/^\+[^+]/gm) || []).length;
      const deletions = (fileSection.match(/^-[^-]/gm) || []).length;

      let changeType = 'modified';
      if (fileSection.includes('new file')) changeType = 'created';
      else if (fileSection.includes('deleted file')) changeType = 'deleted';

      files.push({ path, changeType, additions, deletions });
    }
    return files;
  }

  function getActiveStreams() {
    return Array.from(activeStreams.values()).map(s => ({
      sessionId: s.sessionId,
      startedAt: s.startedAt,
      activityCount: s.activities.length
    }));
  }

  function cancelStream(sessionId) {
    const stream = activeStreams.get(sessionId);
    if (stream) {
      stream.cancel();
      return true;
    }
    return false;
  }

  return { streamSession, getActiveStreams, cancelStream };
}
