/**
 * Artifact Extractor
 * 
 * Extracts and processes artifacts from Jules session activities:
 * - changeSet: Parse unified diffs, extract file changes
 * - bashOutput: Capture command output, exit codes
 * - media: Save images, create data URIs
 */

export function createArtifactExtractor(options = {}) {
  const { outputDir = '/tmp/jules-artifacts' } = options;

  /**
   * Extract all artifacts from a session's activities.
   */
  function extractFromActivities(activities) {
    const artifacts = {
      changeSets: [],
      bashOutputs: [],
      media: [],
      planSteps: [],
      messages: []
    };

    for (const activity of activities) {
      // Extract plan steps
      if (activity.planGenerated?.plan?.steps) {
        artifacts.planSteps.push(...activity.planGenerated.plan.steps);
      }

      // Extract messages
      if (activity.agentMessaged) {
        artifacts.messages.push({
          type: 'agent',
          message: activity.agentMessaged.agentMessage,
          time: activity.createTime
        });
      }
      if (activity.userMessaged) {
        artifacts.messages.push({
          type: 'user',
          message: activity.userMessaged.userMessage,
          time: activity.createTime
        });
      }

      // Extract artifacts
      if (!activity.artifacts) continue;

      for (const artifact of activity.artifacts) {
        if (artifact.changeSet) {
          const extracted = extractChangeSet(artifact.changeSet);
          artifacts.changeSets.push(extracted);
        }
        if (artifact.bashOutput) {
          artifacts.bashOutputs.push(extractBashOutput(artifact.bashOutput));
        }
        if (artifact.media) {
          artifacts.media.push(extractMedia(artifact.media));
        }
      }
    }

    // Compute summary
    artifacts.summary = {
      totalFilesChanged: artifacts.changeSets.reduce((s, cs) => s + cs.files.length, 0),
      totalAdditions: artifacts.changeSets.reduce((s, cs) => s + cs.totalAdditions, 0),
      totalDeletions: artifacts.changeSets.reduce((s, cs) => s + cs.totalDeletions, 0),
      totalCommandsRun: artifacts.bashOutputs.length,
      failedCommands: artifacts.bashOutputs.filter(b => !b.success).length,
      messagesCount: artifacts.messages.length,
      planStepCount: artifacts.planSteps.length,
      mediaCount: artifacts.media.length
    };

    return artifacts;
  }

  /**
   * Extract and parse a changeSet artifact.
   */
  function extractChangeSet(changeSet) {
    const patch = changeSet.gitPatch?.unidiffPatch || '';
    const files = parseUnifiedDiff(patch);

    return {
      type: 'changeSet',
      source: changeSet.source,
      baseCommitId: changeSet.gitPatch?.baseCommitId,
      suggestedCommit: changeSet.gitPatch?.suggestedCommitMessage,
      files,
      totalAdditions: files.reduce((s, f) => s + f.additions, 0),
      totalDeletions: files.reduce((s, f) => s + f.deletions, 0),
      rawPatch: patch
    };
  }

  /**
   * Extract bash output artifact.
   */
  function extractBashOutput(bashOutput) {
    return {
      type: 'bashOutput',
      command: bashOutput.command,
      output: bashOutput.output,
      exitCode: bashOutput.exitCode,
      success: bashOutput.exitCode === 0,
      lines: (bashOutput.output || '').split('\n').length
    };
  }

  /**
   * Extract media artifact.
   */
  function extractMedia(media) {
    return {
      type: 'media',
      mimeType: media.mimeType,
      data: media.data,
      dataUri: `data:${media.mimeType};base64,${media.data}`,
      isImage: media.mimeType?.startsWith('image/'),
      sizeBytes: Math.ceil((media.data?.length || 0) * 3 / 4)
    };
  }

  /**
   * Parse unified diff format into structured file changes.
   */
  function parseUnifiedDiff(patch) {
    if (!patch) return [];

    const files = [];
    const sections = patch.split(/^diff --git /m).filter(Boolean);

    for (const section of sections) {
      const headerMatch = section.match(/a\/(.+?) b\/(.+)/);
      if (!headerMatch) continue;

      const path = headerMatch[2];
      const lines = section.split('\n');
      let additions = 0;
      let deletions = 0;
      let changeType = 'modified';

      if (section.includes('new file mode')) changeType = 'created';
      else if (section.includes('deleted file mode')) changeType = 'deleted';

      for (const line of lines) {
        if (line.startsWith('+') && !line.startsWith('+++')) additions++;
        if (line.startsWith('-') && !line.startsWith('---')) deletions++;
      }

      // Extract hunks
      const hunks = [];
      let currentHunk = null;
      for (const line of lines) {
        const hunkMatch = line.match(/^@@ -(\d+),?\d* \+(\d+),?\d* @@(.*)/);
        if (hunkMatch) {
          if (currentHunk) hunks.push(currentHunk);
          currentHunk = {
            oldStart: parseInt(hunkMatch[1]),
            newStart: parseInt(hunkMatch[2]),
            context: hunkMatch[3].trim(),
            additions: [],
            deletions: []
          };
        } else if (currentHunk) {
          if (line.startsWith('+')) currentHunk.additions.push(line.slice(1));
          else if (line.startsWith('-')) currentHunk.deletions.push(line.slice(1));
        }
      }
      if (currentHunk) hunks.push(currentHunk);

      files.push({ path, changeType, additions, deletions, hunks });
    }

    return files;
  }

  /**
   * Generate a human-readable summary of artifacts.
   */
  function summarize(artifacts) {
    const lines = [];
    const s = artifacts.summary;

    lines.push(`## Session Artifacts Summary`);
    lines.push(`- Files changed: ${s.totalFilesChanged}`);
    lines.push(`- Additions: +${s.totalAdditions}`);
    lines.push(`- Deletions: -${s.totalDeletions}`);
    lines.push(`- Commands run: ${s.totalCommandsRun} (${s.failedCommands} failed)`);
    lines.push(`- Messages: ${s.messagesCount}`);
    lines.push(`- Plan steps: ${s.planStepCount}`);

    if (artifacts.changeSets.length > 0) {
      lines.push(`\n### Changed Files`);
      for (const cs of artifacts.changeSets) {
        for (const file of cs.files) {
          const icon = file.changeType === 'created' ? 'A' : file.changeType === 'deleted' ? 'D' : 'M';
          lines.push(`  [${icon}] ${file.path} (+${file.additions}/-${file.deletions})`);
        }
      }
    }

    if (artifacts.bashOutputs.length > 0) {
      lines.push(`\n### Commands`);
      for (const cmd of artifacts.bashOutputs) {
        const status = cmd.success ? 'OK' : `FAIL(${cmd.exitCode})`;
        lines.push(`  [${status}] $ ${cmd.command}`);
      }
    }

    return lines.join('\n');
  }

  return { extractFromActivities, extractChangeSet, extractBashOutput, extractMedia, parseUnifiedDiff, summarize };
}
