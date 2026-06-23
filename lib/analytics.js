/**
 * Session Analytics Tracker
 * 
 * Tracks and computes analytics across Jules sessions:
 * - Success/failure rates
 * - Average completion times
 * - File change patterns
 * - Cost estimation
 * - Performance trends
 */

export function createAnalytics(options = {}) {
  const sessions = [];
  const metrics = {
    totalSessions: 0,
    completed: 0,
    failed: 0,
    totalDurationMs: 0,
    totalFilesChanged: 0,
    totalAdditions: 0,
    totalDeletions: 0,
    byStatus: {},
    byHour: new Array(24).fill(0),
    dailyStats: {}
  };

  /**
   * Record a session for analytics.
   */
  function recordSession(session, activities = []) {
    const record = {
      id: session.id,
      title: session.title,
      state: session.state,
      createdAt: session.createTime,
      updatedAt: session.updateTime,
      source: session.sourceContext?.source,
      hasPR: !!(session.outputs?.[0]?.pullRequest),
      prUrl: session.outputs?.[0]?.pullRequest?.url
    };

    // Calculate duration
    if (session.createTime && session.updateTime) {
      record.durationMs = new Date(session.updateTime) - new Date(session.createTime);
    }

    // Analyze activities
    record.activityCount = activities.length;
    record.fileChanges = 0;
    record.additions = 0;
    record.deletions = 0;
    record.commandsRun = 0;
    record.failedCommands = 0;

    for (const activity of activities) {
      if (activity.artifacts) {
        for (const artifact of activity.artifacts) {
          if (artifact.changeSet?.gitPatch?.unidiffPatch) {
            const patch = artifact.changeSet.gitPatch.unidiffPatch;
            const lines = patch.split('\n');
            for (const line of lines) {
              if (line.startsWith('+') && !line.startsWith('+++')) record.additions++;
              if (line.startsWith('-') && !line.startsWith('---')) record.deletions++;
            }
            record.fileChanges += (patch.match(/^diff --git /gm) || []).length;
          }
          if (artifact.bashOutput) {
            record.commandsRun++;
            if (artifact.bashOutput.exitCode !== 0) record.failedCommands++;
          }
        }
      }
    }

    sessions.push(record);
    updateMetrics(record);
    return record;
  }

  /**
   * Update aggregate metrics.
   */
  function updateMetrics(record) {
    metrics.totalSessions++;

    if (record.state === 'COMPLETED') metrics.completed++;
    else if (record.state === 'FAILED') metrics.failed++;

    metrics.totalDurationMs += record.durationMs || 0;
    metrics.totalFilesChanged += record.fileChanges;
    metrics.totalAdditions += record.additions;
    metrics.totalDeletions += record.deletions;

    metrics.byStatus[record.state] = (metrics.byStatus[record.state] || 0) + 1;

    // Track by hour
    if (record.createdAt) {
      const hour = new Date(record.createdAt).getHours();
      metrics.byHour[hour]++;
    }

    // Daily stats
    if (record.createdAt) {
      const day = record.createdAt.split('T')[0];
      if (!metrics.dailyStats[day]) {
        metrics.dailyStats[day] = { total: 0, completed: 0, failed: 0, avgDuration: 0, durations: [] };
      }
      const dayStats = metrics.dailyStats[day];
      dayStats.total++;
      if (record.state === 'COMPLETED') dayStats.completed++;
      if (record.state === 'FAILED') dayStats.failed++;
      if (record.durationMs) {
        dayStats.durations.push(record.durationMs);
        dayStats.avgDuration = dayStats.durations.reduce((a, b) => a + b, 0) / dayStats.durations.length;
      }
    }
  }

  /**
   * Get computed analytics report.
   */
  function getReport() {
    const successRate = metrics.totalSessions > 0
      ? ((metrics.completed / metrics.totalSessions) * 100).toFixed(1)
      : 0;

    const avgDuration = metrics.totalSessions > 0
      ? Math.round(metrics.totalDurationMs / metrics.totalSessions)
      : 0;

    const avgFilesPerSession = metrics.totalSessions > 0
      ? (metrics.totalFilesChanged / metrics.totalSessions).toFixed(1)
      : 0;

    // Peak hours
    const peakHour = metrics.byHour.indexOf(Math.max(...metrics.byHour));

    // Estimated cost (rough: ~$0.01 per session for free tier)
    const estimatedCost = metrics.totalSessions * 0.01;

    return {
      overview: {
        totalSessions: metrics.totalSessions,
        completed: metrics.completed,
        failed: metrics.failed,
        successRate: `${successRate}%`,
        avgDurationMs: avgDuration,
        avgDurationFormatted: formatDuration(avgDuration),
        avgFilesPerSession,
        estimatedCost: `$${estimatedCost.toFixed(2)}`
      },
      codeChurn: {
        totalAdditions: metrics.totalAdditions,
        totalDeletions: metrics.totalDeletions,
        netChange: metrics.totalAdditions - metrics.totalDeletions,
        ratio: metrics.totalDeletions > 0
          ? (metrics.totalAdditions / metrics.totalDeletions).toFixed(2)
          : 'N/A'
      },
      patterns: {
        byStatus: metrics.byStatus,
        peakHour: `${peakHour}:00`,
        byHour: metrics.byHour.map((count, i) => ({ hour: i, count }))
      },
      daily: Object.entries(metrics.dailyStats).map(([date, stats]) => ({
        date,
        ...stats,
        avgDuration: Math.round(stats.avgDuration)
      })).sort((a, b) => a.date.localeCompare(b.date)),
      recentSessions: sessions.slice(-10).reverse()
    };
  }

  /**
   * Get sessions matching a filter.
   */
  function filterSessions(predicate) {
    return sessions.filter(predicate);
  }

  /**
   * Export analytics data.
   */
  function exportData() {
    return {
      metrics: { ...metrics },
      sessions: [...sessions],
      report: getReport(),
      exportedAt: new Date().toISOString()
    };
  }

  function formatDuration(ms) {
    if (ms < 1000) return `${ms}ms`;
    if (ms < 60000) return `${(ms / 1000).toFixed(1)}s`;
    const minutes = Math.floor(ms / 60000);
    const seconds = Math.round((ms % 60000) / 1000);
    return `${minutes}m ${seconds}s`;
  }

  return { recordSession, getReport, filterSessions, exportData };
}
