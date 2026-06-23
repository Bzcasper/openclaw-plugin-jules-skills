/**
 * Git Remote Parser
 * 
 * Parses git remote URLs to extract owner, repo, and branch info.
 */

import { execSync } from 'child_process';

export function getRemoteInfo(cwd = '.') {
  try {
    const url = execSync('git remote get-url origin', { cwd, encoding: 'utf-8' }).trim();
    const branch = execSync('git rev-parse --abbrev-ref HEAD', { cwd, encoding: 'utf-8' }).trim();

    // Parse GitHub URL
    const match = url.match(/github\.com[:/](.+?)\/(.+?)(?:\.git)?$/);
    if (!match) throw new Error('Unable to parse git remote URL');

    return { owner: match[1], repo: match[2], branch };
  } catch (err) {
    throw new Error(`Unable to parse git remote: ${err.message}`);
  }
}
