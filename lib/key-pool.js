import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { EventEmitter } from 'events';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const KEYS_FILE = path.join(__dirname, '..', '.jules-keys.json');
const DAILY_LIMIT = 15;
const CONCURRENT_LIMIT = 3;
const RATE_LIMIT_COOLDOWN_MS = 60 * 1000;
const RATE_LIMIT_COOLDOWN_LONG_MS = 5 * 60 * 1000;

export class KeyPool extends EventEmitter {
  constructor() {
    super();
    this.keys = new Map();
    this.currentIndex = 0;
    this._load();
  }

  _load() {
    try {
      if (fs.existsSync(KEYS_FILE)) {
        const data = JSON.parse(fs.readFileSync(KEYS_FILE, 'utf8'));
        for (const [id, entry] of Object.entries(data.keys || {})) {
          this.keys.set(id, {
            key: entry.key,
            label: entry.label || id,
            activeSessions: entry.activeSessions || 0,
            todayUsage: entry.todayUsage || 0,
            todayDate: entry.todayDate || this._today(),
            totalUsage: entry.totalUsage || 0,
            rateLimitedUntil: entry.rateLimitedUntil || 0,
            rateLimitCount: entry.rateLimitCount || 0,
            createdAt: entry.createdAt || Date.now(),
            enabled: entry.enabled !== false,
          });
        }
        this.currentIndex = data.currentIndex || 0;
      }
    } catch { /* ignore corrupt file */ }
    if (this.keys.size === 0) {
      const envKey = process.env.JULES_API_KEY;
      if (envKey) {
        this.addKey(envKey, 'env-default');
      }
    }
  }

  save() {
    const data = { keys: {}, currentIndex: this.currentIndex };
    for (const [id, entry] of this.keys) {
      data.keys[id] = { ...entry };
    }
    fs.writeFileSync(KEYS_FILE, JSON.stringify(data, null, 2));
  }

  addKey(key, label) {
    const id = label || `key-${this.keys.size + 1}`;
    this.keys.set(id, {
      key,
      label: id,
      activeSessions: 0,
      todayUsage: 0,
      todayDate: this._today(),
      totalUsage: 0,
      rateLimitedUntil: 0,
      rateLimitCount: 0,
      createdAt: Date.now(),
      enabled: true,
    });
    this.save();
    this.emit('key-added', id);
    return id;
  }

  removeKey(id) {
    if (!this.keys.has(id)) return false;
    this.keys.delete(id);
    this.save();
    this.emit('key-removed', id);
    return true;
  }

  enableKey(id) {
    const entry = this.keys.get(id);
    if (!entry) return false;
    entry.enabled = true;
    this.save();
    return true;
  }

  disableKey(id) {
    const entry = this.keys.get(id);
    if (!entry) return false;
    entry.enabled = false;
    this.save();
    return true;
  }

  getKey(id) {
    return this.keys.get(id)?.key;
  }

  getEntry(id) {
    return this.keys.get(id);
  }

  getAllKeys() {
    const result = {};
    for (const [id, entry] of this.keys) {
      result[id] = {
        label: entry.label,
        keyPreview: entry.key.slice(0, 8) + '...' + entry.key.slice(-4),
        activeSessions: entry.activeSessions,
        todayUsage: entry.todayUsage,
        totalUsage: entry.totalUsage,
        enabled: entry.enabled,
        rateLimited: entry.rateLimitedUntil > Date.now(),
        rateLimitedUntil: entry.rateLimitedUntil > Date.now()
          ? new Date(entry.rateLimitedUntil).toISOString()
          : null,
        available: this._isAvailable(entry),
      };
    }
    return result;
  }

  _today() {
    return new Date().toISOString().split('T')[0];
  }

  _resetDailyIfNeeded(entry) {
    const today = this._today();
    if (entry.todayDate !== today) {
      entry.todayUsage = 0;
      entry.todayDate = today;
      entry.rateLimitedUntil = 0;
      entry.rateLimitCount = 0;
    }
  }

  _isAvailable(entry) {
    if (!entry.enabled) return false;
    this._resetDailyIfNeeded(entry);
    if (entry.todayUsage >= DAILY_LIMIT) return false;
    if (entry.activeSessions >= CONCURRENT_LIMIT) return false;
    if (entry.rateLimitedUntil > Date.now()) return false;
    return true;
  }

  _totalAvailable() {
    let count = 0;
    for (const [, entry] of this.keys) {
      if (this._isAvailable(entry)) count++;
    }
    return count;
  }

  acquire() {
    const keys = Array.from(this.keys.entries());
    const total = keys.length;
    if (total === 0) return null;

    for (let i = 0; i < total; i++) {
      const idx = (this.currentIndex + i) % total;
      const [id, entry] = keys[idx];
      if (this._isAvailable(entry)) {
        this.currentIndex = (idx + 1) % total;
        entry.activeSessions++;
        entry.todayUsage++;
        entry.totalUsage++;
        this._resetDailyIfNeeded(entry);
        this.save();
        this.emit('key-acquired', id, entry);
        return { id, key: entry.key, label: entry.label };
      }
    }
    return null;
  }

  release(id) {
    const entry = this.keys.get(id);
    if (!entry) return;
    entry.activeSessions = Math.max(0, entry.activeSessions - 1);
    this.save();
    this.emit('key-released', id, entry);
  }

  markRateLimited(id, retryAfterMs) {
    const entry = this.keys.get(id);
    if (!entry) return 0;
    entry.rateLimitCount++;
    const cooldown = retryAfterMs
      || (entry.rateLimitCount >= 3 ? RATE_LIMIT_COOLDOWN_LONG_MS : RATE_LIMIT_COOLDOWN_MS);
    entry.rateLimitedUntil = Date.now() + cooldown;
    this.save();
    this.emit('key-rate-limited', id, cooldown);
    const available = this._totalAvailable();
    this.emit('pool-status', {
      availableKeys: available,
      totalKeys: this.keys.size,
    });
    return available;
  }

  getPoolStatus() {
    let remaining = 0;
    let concurrentSlots = 0;
    for (const [, entry] of this.keys) {
      if (!entry.enabled) continue;
      this._resetDailyIfNeeded(entry);
      remaining += Math.max(0, DAILY_LIMIT - entry.todayUsage);
      concurrentSlots += Math.max(0, CONCURRENT_LIMIT - entry.activeSessions);
    }
    return {
      totalKeys: this.keys.size,
      enabledKeys: Array.from(this.keys.values()).filter(e => e.enabled).length,
      availableKeys: this._totalAvailable(),
      remainingDailyTasks: remaining,
      availableConcurrentSlots: concurrentSlots,
      limits: {
        dailyPerKey: DAILY_LIMIT,
        concurrentPerKey: CONCURRENT_LIMIT,
        totalDailyCapacity: this.keys.size * DAILY_LIMIT,
        totalConcurrentCapacity: this.keys.size * CONCURRENT_LIMIT,
      },
    };
  }
}

let instance = null;

export function getKeyPool() {
  if (!instance) instance = new KeyPool();
  return instance;
}

export { DAILY_LIMIT, CONCURRENT_LIMIT };
