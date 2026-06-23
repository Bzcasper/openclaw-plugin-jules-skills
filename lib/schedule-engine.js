import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { EventEmitter } from 'events';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SCHEDULES_FILE = path.join(
  process.env.HOME || '.', '.config', 'openclaw', 'jules-schedules.json'
);

export class ScheduleEngine extends EventEmitter {
  constructor(julesClient) {
    super();
    this.jules = julesClient;
    this.schedules = new Map();
    this.timers = new Map();
    this._load();
  }

  _load() {
    try {
      if (fs.existsSync(SCHEDULES_FILE)) {
        const data = JSON.parse(fs.readFileSync(SCHEDULES_FILE, 'utf8'));
        for (const [id, entry] of Object.entries(data.schedules || {})) {
          this.schedules.set(id, entry);
        }
      }
    } catch { /* ignore */ }
  }

  _save() {
    const dir = path.dirname(SCHEDULES_FILE);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    const data = { schedules: {} };
    for (const [id, entry] of this.schedules) {
      data.schedules[id] = entry;
    }
    fs.writeFileSync(SCHEDULES_FILE, JSON.stringify(data, null, 2));
  }

  addSchedule(config) {
    const {
      name,
      cron,
      prompt,
      sourceId,
      baseBranch = 'main',
      autoPr = true,
      requirePlanApproval = false,
      enabled = true,
      timezone,
    } = config;

    const id = `sched-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    const schedule = {
      id,
      name: name || id,
      cron,
      prompt,
      sourceId,
      baseBranch,
      autoPr,
      requirePlanApproval,
      enabled,
      timezone,
      createdAt: new Date().toISOString(),
      lastRun: null,
      lastSessionId: null,
      runCount: 0,
    };

    this.schedules.set(id, schedule);
    this._save();

    if (enabled) {
      this._scheduleTimer(schedule);
    }

    this.emit('schedule-added', schedule);
    return schedule;
  }

  removeSchedule(id) {
    const schedule = this.schedules.get(id);
    if (!schedule) return false;

    const timer = this.timers.get(id);
    if (timer) {
      clearTimeout(timer);
      this.timers.delete(id);
    }

    this.schedules.delete(id);
    this._save();
    this.emit('schedule-removed', id);
    return true;
  }

  enableSchedule(id) {
    const schedule = this.schedules.get(id);
    if (!schedule) return false;
    schedule.enabled = true;
    this._save();
    this._scheduleTimer(schedule);
    return true;
  }

  disableSchedule(id) {
    const schedule = this.schedules.get(id);
    if (!schedule) return false;
    schedule.enabled = false;
    const timer = this.timers.get(id);
    if (timer) {
      clearTimeout(timer);
      this.timers.delete(id);
    }
    this._save();
    return true;
  }

  listSchedules() {
    return Array.from(this.schedules.values());
  }

  getSchedule(id) {
    return this.schedules.get(id) || null;
  }

  getNextRun(cronExpr) {
    const parts = cronExpr.split(' ');
    if (parts.length !== 5) return null;

    const [min, hour, day, month, dow] = parts;
    const now = new Date();
    const next = new Date(now);

    if (month !== '*') next.setMonth(parseInt(month) - 1);
    if (day !== '*') next.setDate(parseInt(day));
    if (hour !== '*') next.setHours(parseInt(hour));
    if (min !== '*') next.setMinutes(parseInt(min));
    next.setSeconds(0);

    if (next <= now) {
      next.setDate(next.getDate() + 1);
    }

    return next.toISOString();
  }

  async _executeSchedule(schedule) {
    try {
      const session = await this.jules.createSession({
        prompt: schedule.prompt,
        sourceId: schedule.sourceId,
        baseBranch: schedule.baseBranch,
        autoPr: schedule.autoPr,
        requirePlanApproval: schedule.requirePlanApproval,
        title: `[Scheduled] ${schedule.name}`,
      });

      schedule.lastRun = new Date().toISOString();
      schedule.lastSessionId = session.name?.split('/')?.pop() || session.id;
      schedule.runCount++;
      this._save();

      this.emit('schedule-executed', { schedule, session });
      return session;
    } catch (err) {
      this.emit('schedule-error', { schedule, error: err });
      throw err;
    }
  }

  _scheduleTimer(schedule) {
    if (this.timers.has(schedule.id)) {
      clearTimeout(this.timers.get(schedule.id));
    }

    const nextRun = this.getNextRun(schedule.cron);
    if (!nextRun) return;

    const delay = new Date(nextRun).getTime() - Date.now();
    if (delay <= 0) return;

    const timer = setTimeout(async () => {
      await this._executeSchedule(schedule);
      this._scheduleTimer(schedule);
    }, delay);

    this.timers.set(schedule.id, timer);
  }

  startAll() {
    for (const [, schedule] of this.schedules) {
      if (schedule.enabled) {
        this._scheduleTimer(schedule);
      }
    }
  }

  stopAll() {
    for (const [, timer] of this.timers) {
      clearTimeout(timer);
    }
    this.timers.clear();
  }
}

let instance = null;

export function getScheduleEngine(julesClient) {
  if (!instance) instance = new ScheduleEngine(julesClient);
  return instance;
}
