import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'fs';
import { join } from 'path';

const CACHE_DIR = join(process.env.HOME || '.', '.cache', 'openclaw-jules');

export function createCachePlugin() {
  if (!existsSync(CACHE_DIR)) {
    mkdirSync(CACHE_DIR, { recursive: true });
  }

  return {
    async hook(request, octokit) {
      const key = Buffer.from(request.url || '').toString('base64').replace(/=/g, '');
      const cachePath = join(CACHE_DIR, `${key}.json`);

      let cached = null;
      try {
        cached = JSON.parse(readFileSync(cachePath, 'utf-8'));
      } catch {}

      if (cached?.etag) {
        request.headers = request.headers || {};
        request.headers['If-None-Match'] = cached.etag;
      }

      const response = await request(request.options || request);

      if (response.status === 304 && cached) {
        return cached.data;
      }

      if (response.status === 200) {
        const etag = response.headers?.etag;
        if (etag) {
          writeFileSync(cachePath, JSON.stringify({ etag, data: response.data }));
        }
      }

      return response.data;
    }
  };
}
