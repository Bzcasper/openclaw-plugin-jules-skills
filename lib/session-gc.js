/**
 * Session Garbage Collector / Cleanup System
 *
 * Automatically cleans up old, stale, and duplicate sessions.
 * Runs on a schedule to keep session storage organized.
 *
 * Features:
 * - Auto-delete sessions older than N days
 * - Archive completed sessions before deletion
 * - Clean stale sessions stuck in non-terminal states
 * - Deduplicate scheduled task sessions
 * - Tag sessions for organization
 * - Generate cleanup reports
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const TAGS_FILE = path.join(
  process.env.HOME || '.', '.config', 'openclaw', 'jules-session-tags.json'
);

export function createSessionGC(options = {}) {
  const {
    julesClient,
    maxAgeDays = 30,
    archiveBeforeDelete = true,
    staleThresholdMinutes = 60,
    dryRun = false,
  } = options;

  const tags = new Map();
  _loadTags();

  function _loadTags() {
    try {
      if (fs.existsSync(TAGS_FILE)) {
        const data = JSON.parse(fs.readFileSync(TAGS_FILE, 'utf8'));
        for (const [id, tagSet] of Object.entries(data.tags || {})) {
          tags.set(id, tagSet);
        }
      }
    } catch { /* ignore */ }
  }

  function _saveTags() {
    const dir = path.dirname(TAGS_FILE);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    const data = { tags: {} };
    for (const [id, tagSet] of tags) {
      data.tags[id] = tagSet;
    }
    fs.writeFileSync(TAGS_FILE, JSON.stringify(data, null, 2));
  }

  /**
   * Run full cleanup pipeline. Returns report of actions taken.
   */
  async function runCleanup(options = {}) {
    const { maxAge = maxAgeDays, archive = archiveBeforeDelete, maxStale = staleThresholdMinutes } = options;
    const report = {
      timestamp: new Date().toISOString(),
      deleted: [],
      archived: [],
      staleCleaned: [],
      duplicatesFound: [],
      errors: [],
      spaceSaved: 0,
    };

    try {
      // 1. Fetch all sessions
      let allSessions = [];
      let pageToken = null;
      do {
        const result = await julesClient.listSessions({ pageSize: 100, pageToken });
        allSessions.push(...(result.sessions || []));
        pageToken = result.nextPageToken;
      } while (pageToken);

      // 2. Clean old sessions
      const cutoffDate = new Date();
      cutoffDate.setDate(cutoffDate.getDate() - maxAge);

      for (const session of allSessions) {
        const createdAt = new Date(session.createTime || session.createdAt);
        const ageDays = (Date.now() - createdAt.getTime()) / (1000 * 60 * 60 * 24);

        if (ageDays > maxAge) {
          if (archive && session.state === 'COMPLETED') {
            report.archived.push({
              id: session.name || session.id,
              state: session.state,
              ageDays: Math.round(ageDays),
              title: session.title,
            });
            if (!dryRun) {
              _archiveSession(session);
            }
          }

          if (!dryRun) {
            try {
              await julesClient.deleteSession(session.name || session.id);
              report.deleted.push({
                id: session.name || session.id,
                state: session.state,
                ageDays: Math.round(ageDays),
              });
            } catch (err) {
              report.errors.push({ sessionId: session.id, error: err.message });
            }
          } else {
            report.deleted.push({
              id: session.name || session.id,
              state: session.state,
              ageDays: Math.round(ageDays),
              dryRun: true,
            });
          }
        }
      }

      // 3. Clean stale sessions
      const staleThreshold = new Date();
      staleThreshold.setMinutes(staleThreshold.getMinutes() - maxStale);

      for (const session of allSessions) {
        const state = session.state;
        const isTerminal = ['COMPLETED', 'FAILED', 'CANCELLED'].includes(state);
        if (!isTerminal) {
          const updatedAt = new Date(session.updateTime || session.createTime);
          if (updatedAt < staleThreshold) {
            report.staleCleaned.push({
              id: session.name || session.id,
              state,
              lastUpdate: session.updateTime,
              stuckMinutes: Math.round((Date.now() - updatedAt.getTime()) / 60000),
            });
            if (!dryRun) {
              try {
                await julesClient.cancelSession(session.name || session.id);
              } catch (err) {
                report.errors.push({ sessionId: session.id, error: `Cancel failed: ${err.message}` });
              }
            }
          }
        }
      }

      // 4. Deduplicate scheduled sessions
      const byTitle = new Map();
      for (const session of allSessions) {
        if (session.title?.startsWith('[Scheduled]')) {
          const key = `${session.title}|${session.state}`;
          if (!byTitle.has(key)) byTitle.set(key, []);
          byTitle.get(key).push(session);
        }
      }

      for (const [key, duplicates] of byTitle) {
        if (duplicates.length > 1) {
          // Keep the most recent, delete the rest
          duplicates.sort((a, b) =>
            new Date(b.createTime || 0).getTime() - new Date(a.createTime || 0).getTime()
          );
          const toDelete = duplicates.slice(1);
          report.duplicatesFound.push({
            title: key.split('|')[0],
            state: key.split('|')[1],
            count: duplicates.length,
            keeping: duplicates[0].name || duplicates[0].id,
            removing: toDelete.map(s => s.name || s.id),
          });
          if (!dryRun) {
            for (const dup of toDelete) {
              try {
                await julesClient.deleteSession(dup.name || dup.id);
              } catch (err) {
                report.errors.push({ sessionId: dup.id, error: `Dedup failed: ${err.message}` });
              }
            }
          }
        }
      }

    } catch (err) {
      report.errors.push({ error: err.message });
    }

    return report;
  }

  /**
   * Archive a session to local JSON before deletion.
   */
  function _archiveSession(session) {
    const archiveDir = path.join(
      process.env.HOME || '.', '.config', 'openclaw', 'jules-archive'
    );
    if (!fs.existsSync(archiveDir)) fs.mkdirSync(archiveDir, { recursive: true });

    const id = (session.name || session.id || 'unknown').replace(/\//g, '_');
    const archiveFile = path.join(archiveDir, `${id}.json`);

    const archiveEntry = {
      ...session,
      archivedAt: new Date().toISOString(),
    };

    fs.writeFileSync(archiveFile, JSON.stringify(archiveEntry, null, 2));
  }

  /**
   * Tag a session for organization.
   */
  function tagSession(sessionId, tag) {
    if (!tags.has(sessionId)) tags.set(sessionId, new Set());
    tags.get(sessionId).add(tag);
    _saveTags();
    return { sessionId, tags: Array.from(tags.get(sessionId)) };
  }

  /**
   * Remove a tag from a session.
   */
  function untagSession(sessionId, tag) {
    const sessionTags = tags.get(sessionId);
    if (sessionTags) {
      sessionTags.delete(tag);
      if (sessionTags.size === 0) tags.delete(sessionId);
      _saveTags();
    }
    return { sessionId, tags: tags.has(sessionId) ? Array.from(tags.get(sessionId)) : [] };
  }

  /**
   * Get tags for a session.
   */
  function getSessionTags(sessionId) {
    return tags.has(sessionId) ? Array.from(tags.get(sessionId)) : [];
  }

  /**
   * Find sessions by tag.
   */
  function findByTag(tag) {
    const results = [];
    for (const [id, tagSet] of tags) {
      if (tagSet.has(tag)) results.push(id);
    }
    return results;
  }

  /**
   * Get all tags in use.
   */
  function getAllTags() {
    const tagCounts = {};
    for (const [, tagSet] of tags) {
      for (const tag of tagSet) {
        tagCounts[tag] = (tagCounts[tag] || 0) + 1;
      }
    }
    return tagCounts;
  }

  /**
   * Get cleanup stats without running cleanup.
   */
  async function getStats() {
    let allSessions = [];
    let pageToken = null;
    do {
      const result = await julesClient.listSessions({ pageSize: 100, pageToken });
      allSessions.push(...(result.sessions || []));
      pageToken = result.nextPageToken;
    } while (pageToken);

    const now = Date.now();
    const byState = {};
    const ageBuckets = { 'under_1d': 0, '1_7d': 0, '7_30d': 0, 'over_30d': 0 };
    let staleCount = 0;
    const staleThreshold = new Date();
    staleThreshold.setMinutes(staleThreshold.getMinutes() - staleThresholdMinutes);

    for (const session of allSessions) {
      const state = session.state || 'UNKNOWN';
      byState[state] = (byState[state] || 0) + 1;

      const age = now - new Date(session.createTime || 0).getTime();
      const ageDays = age / (1000 * 60 * 60 * 24);

      if (ageDays < 1) ageBuckets['under_1d']++;
      else if (ageDays < 7) ageBuckets['1_7d']++;
      else if (ageDays < 30) ageBuckets['7_30d']++;
      else ageBuckets['over_30d']++;

      const isTerminal = ['COMPLETED', 'FAILED', 'CANCELLED'].includes(state);
      if (!isTerminal && new Date(session.updateTime || session.createTime) < staleThreshold) {
        staleCount++;
      }
    }

    return {
      total: allSessions.length,
      byState,
      ageBuckets,
      staleSessions: staleCount,
      taggedSessions: tags.size,
      allTags: getAllTags(),
    };
  }

  return {
    runCleanup,
    tagSession,
    untagSession,
    getSessionTags,
    findByTag,
    getAllTags,
    getStats,
  };
}
