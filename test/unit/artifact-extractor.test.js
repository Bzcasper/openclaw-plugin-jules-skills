import { describe, it } from 'node:test';
import assert from 'node:assert';
import { createArtifactExtractor } from '../../lib/artifact-extractor.js';

describe('ArtifactExtractor', () => {
  const extractor = createArtifactExtractor();

  describe('parseUnifiedDiff', () => {
    it('parses a unified diff', () => {
      const diff = `--- a/src/utils.js
+++ b/src/utils.js
@@ -1,5 +1,7 @@
 export function add(a, b) {
-  return a - b;
+  return a + b;
 }
+
+export function subtract(a, b) { return a - b; }
`;
      const result = extractor.parseUnifiedDiff(diff);
      assert.ok(result);
    });

    it('handles empty diff', () => {
      const result = extractor.parseUnifiedDiff('');
      assert.ok(result);
    });
  });

  describe('extractFromActivities', () => {
    it('extracts changeSet artifacts', () => {
      const activities = [
        {
          artifacts: [
            {
              changeSet: {
                gitPatch: {
                  unidiffPatch: '--- a/file.js\n+++ b/file.js\n@@ -1 +1 @@\n-old\n+new'
                }
              }
            }
          ]
        }
      ];
      const result = extractor.extractFromActivities(activities);
      assert.ok(result);
    });

    it('extracts bashOutput artifacts', () => {
      const activities = [
        {
          artifacts: [
            {
              bashOutput: {
                command: 'npm test',
                output: 'All tests passed',
                exitCode: 0
              }
            }
          ]
        }
      ];
      const result = extractor.extractFromActivities(activities);
      assert.ok(result);
    });

    it('extracts media artifacts', () => {
      const activities = [
        {
          artifacts: [
            {
              media: {
                data: 'base64data',
                mimeType: 'image/png'
              }
            }
          ]
        }
      ];
      const result = extractor.extractFromActivities(activities);
      assert.ok(result);
    });
  });

  describe('summarize', () => {
    it('summarizes artifacts', () => {
      const artifacts = {
        summary: {
          totalFilesChanged: 2,
          totalAdditions: 10,
          totalDeletions: 3,
          totalCommandsRun: 5,
          failedCommands: 1,
          messagesCount: 2,
          planStepCount: 3,
        },
        changeSets: [
          { files: [{ path: 'a.js', changeType: 'modified', additions: 5, deletions: 2 }] }
        ],
        bashOutputs: [{ command: 'test', exitCode: 0 }],
        messages: []
      };
      const summary = extractor.summarize(artifacts);
      assert.ok(typeof summary === 'string');
      assert.ok(summary.length > 0);
      assert.ok(summary.includes('a.js'));
    });
  });
});
