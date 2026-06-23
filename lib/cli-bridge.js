/**
 * CLI Bridge
 * 
 * Integrates the @google/jules CLI into OpenClaw.
 * Enables:
 * - jules new "task" — create sessions from shell
 * - jules remote list — list repos/sessions
 * - jules remote pull — apply patches locally
 * - TUI dashboard mode
 * - Piping with gh, jq, gemini
 * 
 * Requires: npm install -g @google/jules
 */

import { execSync, spawn } from 'child_process';

export function createCliBridge(options = {}) {
  const { julesApiKey, timeoutMs = 30000 } = options;

  /**
   * Check if @google/jules CLI is installed.
   */
  function isInstalled() {
    try {
      execSync('jules --version', { encoding: 'utf-8', timeout: 5000 });
      return true;
    } catch {
      return false;
    }
  }

  /**
   * Get CLI version.
   */
  function getVersion() {
    try {
      return execSync('jules --version', { encoding: 'utf-8', timeout: 5000 }).trim();
    } catch {
      return null;
    }
  }

  /**
   * Create a new session via CLI.
   * jules new [--repo <repo>] [--parallel <n>] "<prompt>"
   */
  async function newSession(prompt, options = {}) {
    const { repo, parallel, timeout } = options;
    const args = ['new'];
    if (repo) args.push('--repo', repo);
    if (parallel) args.push('--parallel', String(parallel));
    args.push(prompt);

    return execCommand('jules', args, { timeout: timeout || timeoutMs });
  }

  /**
   * List repos or sessions via CLI.
   * jules remote list --repo | --session
   */
  async function list(options = {}) {
    const { repos = false, sessions = false } = options;
    const args = ['remote', 'list'];
    if (repos) args.push('--repo');
    if (sessions) args.push('--session');

    return execCommand('jules', args);
  }

  /**
   * Pull results from a session.
   * jules remote pull --session <id>
   */
  async function pull(sessionId) {
    return execCommand('jules', ['remote', 'pull', '--session', sessionId]);
  }

  /**
   * Create session and wait for completion.
   */
  async function createAndWait(prompt, options = {}) {
    const { repo, timeout = 600000 } = options;
    const args = ['new'];
    if (repo) args.push('--repo', repo);
    args.push(prompt);

    return execCommand('jules', args, { timeout });
  }

  /**
   * Pipe content to jules new via stdin.
   */
  async function pipeToSession(content, options = {}) {
    const { repo } = options;
    const args = ['new'];
    if (repo) args.push('--repo', repo);
    args.push('-');  // Read from stdin

    return new Promise((resolve, reject) => {
      const proc = spawn('jules', args, {
        env: { ...process.env, JULES_API_KEY: julesApiKey },
        timeout: timeoutMs
      });

      let stdout = '';
      let stderr = '';

      proc.stdout.on('data', (data) => { stdout += data; });
      proc.stderr.on('data', (data) => { stderr += data; });

      proc.on('close', (code) => {
        if (code === 0) resolve({ output: stdout.trim() });
        else reject(new Error(stderr || `Exit code ${code}`));
      });

      proc.on('error', reject);

      // Write content to stdin and close
      proc.stdin.write(content);
      proc.stdin.end();
    });
  }

  /**
   * Run a shell pipeline that creates Jules sessions.
   * E.g., gh issue list | jq ... | jules new
   */
  async function pipePipeline(pipeline, options = {}) {
    return new Promise((resolve, reject) => {
      const proc = spawn('sh', ['-c', pipeline], {
        env: { ...process.env, JULES_API_KEY: julesApiKey },
        timeout: options.timeout || timeoutMs
      });

      let stdout = '';
      let stderr = '';

      proc.stdout.on('data', (data) => { stdout += data; });
      proc.stderr.on('data', (data) => { stderr += data; });

      proc.on('close', (code) => {
        if (code === 0) resolve({ output: stdout.trim() });
        else reject(new Error(stderr || `Pipeline exit code ${code}`));
      });

      proc.on('error', reject);
    });
  }

  /**
   * Execute a jules CLI command.
   */
  async function execCommand(command, args = [], options = {}) {
    const env = { ...process.env };
    if (julesApiKey) env.JULES_API_KEY = julesApiKey;

    return new Promise((resolve, reject) => {
      const proc = spawn(command, args, {
        env,
        timeout: options.timeout || timeoutMs,
        stdio: ['pipe', 'pipe', 'pipe']
      });

      let stdout = '';
      let stderr = '';

      proc.stdout.on('data', (data) => { stdout += data; });
      proc.stderr.on('data', (data) => { stderr += data; });

      proc.on('close', (code) => {
        if (code === 0) resolve({ output: stdout.trim(), exitCode: code });
        else reject(new Error(stderr || `Exit code ${code}`));
      });

      proc.on('error', reject);
    });
  }

  /**
   * Install @google/jules if not present.
   */
  async function install() {
    if (isInstalled()) return { installed: true, version: getVersion() };

    try {
      await execCommand('npm', ['install', '-g', '@google/jules'], { timeout: 60000 });
      return { installed: true, version: getVersion() };
    } catch (err) {
      return { installed: false, error: err.message };
    }
  }

  return {
    isInstalled,
    getVersion,
    newSession,
    list,
    pull,
    createAndWait,
    pipeToSession,
    pipePipeline,
    install
  };
}
