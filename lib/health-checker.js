/**
 * Health Checker / Diagnostics
 *
 * Runs comprehensive diagnostics on the Jules plugin setup:
 * - API connectivity and key validity
 * - CLI installation and version
 * - Session store connectivity
 * - Scheduled tasks status
 * - Key pool capacity
 * - Integration health (Supabase, Slack, etc.)
 * - System requirements
 */

import { execSync } from 'node:child_process';
import fs from 'fs';
import os from 'os';

export function createHealthChecker(options = {}) {
  const {
    julesClient,
    keyPool,
    scheduleEngine,
    cliBridge,
    integrations,
  } = options;

  /**
   * Run full health check. Returns detailed report.
   */
  async function runHealthCheck() {
    const checks = [];
    const startTime = Date.now();

    // 1. API connectivity
    checks.push(await checkApiConnectivity());

    // 2. Key pool status
    checks.push(checkKeyPool());

    // 3. CLI status
    checks.push(checkCli());

    // 4. Schedule engine
    checks.push(checkScheduleEngine());

    // 5. System info
    checks.push(checkSystem());

    // 6. Integration health
    if (integrations) {
      checks.push(await checkIntegrations());
    }

    // 7. File system
    checks.push(checkFileSystem());

    const overall = checks.every(c => c.status === 'ok') ? 'healthy'
      : checks.some(c => c.status === 'error') ? 'unhealthy'
      : 'degraded';

    return {
      status: overall,
      timestamp: new Date().toISOString(),
      durationMs: Date.now() - startTime,
      checks,
    };
  }

  async function checkApiConnectivity() {
    const start = Date.now();
    try {
      const sources = await julesClient.listSources(1);
      return {
        name: 'Jules API',
        status: 'ok',
        message: `Connected. ${sources.length} source(s) accessible.`,
        latencyMs: Date.now() - start,
      };
    } catch (err) {
      return {
        name: 'Jules API',
        status: 'error',
        message: err.message,
        latencyMs: Date.now() - start,
      };
    }
  }

  function checkKeyPool() {
    try {
      const status = keyPool.getPoolStatus();
      const hasKeys = status.totalKeys > 0;
      const hasCapacity = status.availableKeys > 0;

      return {
        name: 'Key Pool',
        status: !hasKeys ? 'warn' : hasCapacity ? 'ok' : 'warn',
        message: hasKeys
          ? `${status.availableKeys}/${status.totalKeys} keys available, ${status.remainingDaily} daily tasks remaining`
          : 'No API keys configured. Use jules_add_api_key.',
        details: status,
      };
    } catch (err) {
      return { name: 'Key Pool', status: 'error', message: err.message };
    }
  }

  function checkCli() {
    try {
      const installed = cliBridge.isInstalled();
      const version = cliBridge.getVersion();

      return {
        name: 'Jules CLI',
        status: installed ? 'ok' : 'warn',
        message: installed ? `Installed v${version}` : 'Not installed. Run jules_cli_install.',
        details: { installed, version },
      };
    } catch (err) {
      return { name: 'Jules CLI', status: 'error', message: err.message };
    }
  }

  function checkScheduleEngine() {
    try {
      const schedules = scheduleEngine.listSchedules();
      const enabled = schedules.filter(s => s.enabled);
      const failed = schedules.filter(s => s.lastRun && s.runCount === 0);

      return {
        name: 'Schedule Engine',
        status: failed.length > 0 ? 'warn' : 'ok',
        message: `${schedules.length} total, ${enabled.length} enabled, ${failed.length} never ran`,
        details: {
          total: schedules.length,
          enabled: enabled.length,
          failed: failed.length,
        },
      };
    } catch (err) {
      return { name: 'Schedule Engine', status: 'error', message: err.message };
    }
  }

  function checkSystem() {
    const info = {
      platform: os.platform(),
      arch: os.arch(),
      nodeVersion: process.version,
      memoryMB: Math.round(os.totalmem() / 1024 / 1024),
      freeMemoryMB: Math.round(os.freemem() / 1024 / 1024),
      uptime: Math.round(os.uptime() / 3600),
    };

    const nodeOk = parseInt(process.version.slice(1)) >= 18;
    const memoryOk = info.freeMemoryMB > 256;

    return {
      name: 'System',
      status: nodeOk && memoryOk ? 'ok' : 'warn',
      message: `Node ${info.nodeVersion}, ${info.freeMemoryMB}MB free, ${info.platform}/${info.arch}`,
      details: info,
    };
  }

  async function checkIntegrations() {
    const services = [];
    const env = process.env;

    if (env.SUPABASE_URL) {
      services.push({ name: 'Supabase', configured: true, url: env.SUPABASE_URL });
    }
    if (env.LINEAR_API_KEY) {
      services.push({ name: 'Linear', configured: true });
    }
    if (env.SLACK_WEBHOOK_URL) {
      services.push({ name: 'Slack', configured: true });
    }
    if (env.DISCORD_WEBHOOK_URL) {
      services.push({ name: 'Discord', configured: true });
    }
    if (env.NOTION_API_KEY) {
      services.push({ name: 'Notion', configured: true });
    }
    if (env.TRELLO_API_KEY) {
      services.push({ name: 'Trello', configured: true });
    }
    if (env.JIRA_BASE_URL) {
      services.push({ name: 'Jira', configured: true });
    }
    if (env.MEM0_API_KEY) {
      services.push({ name: 'Mem0', configured: true });
    }

    return {
      name: 'Integrations',
      status: services.length > 0 ? 'ok' : 'warn',
      message: `${services.length} integration(s) configured`,
      details: services,
    };
  }

  function checkFileSystem() {
    const configDir = `${process.env.HOME || os.homedir()}/.config/openclaw`;
    const archiveDir = `${configDir}/jules-archive`;
    const schedulesFile = `${configDir}/jules-schedules.json`;

    const checks = {
      configDir: fs.existsSync(configDir),
      archiveDir: fs.existsSync(archiveDir),
      schedulesFile: fs.existsSync(schedulesFile),
      workspace: fs.existsSync(process.cwd()),
    };

    let archiveCount = 0;
    if (checks.archiveDir) {
      try {
        archiveCount = fs.readdirSync(archiveDir).filter(f => f.endsWith('.json')).length;
      } catch { /* ignore */ }
    }

    return {
      name: 'File System',
      status: checks.configDir ? 'ok' : 'warn',
      message: checks.configDir
        ? `Config dir exists. ${archiveCount} archived sessions.`
        : 'Config directory not found. Will be created on first use.',
      details: { ...checks, archiveCount },
    };
  }

  /**
   * Quick health check — just returns overall status.
   */
  async function quickCheck() {
    try {
      await julesClient.listSources(1);
      return { status: 'ok' };
    } catch {
      return { status: 'error', message: 'API unreachable' };
    }
  }

  return { runHealthCheck, quickCheck };
}
