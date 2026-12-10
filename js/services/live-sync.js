/**
 * Stylus & Tablet Blitz - Google Sheet Background Sync Service
 * Polls Google Sheet CSV with abort timeouts, strict status enforcement,
 * exponential backoff on failure, and signature-based diffing.
 */

import { GOOGLE_SHEET_ID, GOOGLE_SHEET_TABS, getTabCsvUrl } from '../config.js?v=5.72.0';
import {
  isUsableDesignation,
  normalizeCategory,
  extractDriveFileId,
  buildVideoObject,
  computeVideosSignature,
  parseCSV
} from './sheet-service.js?v=5.72.0';

const CACHE_STORAGE_KEY = 'gbblitz_cached_videos_v33';
const CACHE_SIG_KEY = 'gbblitz_cached_sig_v33';
const MIN_COOLDOWN_MS = 30000; // 30s cooldown between visibility/focus syncs
const FETCH_TIMEOUT_MS = 12000; // 12s abort timeout per sheet fetch

function detectHeaders(headerRow) {
  const map = { title: -1, link: -1, status: -1, category: -1, device: -1 };
  if (!headerRow || headerRow.length === 0) return map;

  let statusIdx = -1;
  let designationIdx = -1;

  headerRow.forEach((col, idx) => {
    const c = String(col).toLowerCase().trim();
    if (c.includes('title')) {
      map.title = idx;
    } else if (c.includes('link') || c.includes('url') || (c.includes('submit') && c.includes('video'))) {
      map.link = idx;
    } else if (c.includes('device') || c.includes('product') || c.includes('model')) {
      map.device = idx;
    } else if (c.includes('teach-back') || c.includes('sentiment') || c.includes('wave') || c.includes('blitz') || c.includes('category')) {
      map.category = idx;
    } else if (c.includes('status')) {
      statusIdx = idx;
    } else if (c.includes('designation')) {
      designationIdx = idx;
    }
  });

  if (statusIdx >= 0) {
    map.status = statusIdx;
    if (map.category < 0 && designationIdx >= 0) {
      map.category = designationIdx;
    }
  } else if (designationIdx >= 0) {
    map.status = designationIdx;
  }

  return map;
}

function isExactCategoryLabel(val) {
  const clean = String(val || '').trim().toLowerCase();
  return clean === 'sentiment' || clean === 'teach-back' || clean === 'teachback' || clean === 'teach back';
}

export class SheetSyncService {
  constructor(options = {}) {
    this.sheetId = options.sheetId || GOOGLE_SHEET_ID;
    this.tabs = options.tabs || GOOGLE_SHEET_TABS;
    this.pollInterval = options.pollInterval || 60000; // 60s background polling
    this.onUpdate = options.onUpdate || (() => {});
    this.lastSignature = null;
    this.lastSyncTime = 0;
    this.isSyncing = false;
    this.timer = null;
    this.consecutiveFailures = 0;
    this.listenersBound = false;

    // Hydrate last signature from cache if available
    try {
      this.lastSignature = localStorage.getItem(CACHE_SIG_KEY) || null;
    } catch (_) {}
  }

  /**
   * Retrieves cached videos from localStorage for instant cold-start render,
   * strictly validating Drive IDs and approval status.
   */
  static getCachedVideos() {
    try {
      const raw = localStorage.getItem(CACHE_STORAGE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed) || parsed.length === 0) return null;

      const validated = [];
      const seen = new Set();
      for (const v of parsed) {
        if (!v || !isUsableDesignation(v.designation)) continue;
        const built = buildVideoObject({
          fileId: v.driveFileId,
          title: v.title,
          designation: v.designation,
          category: v.category || v.wave
        });
        if (!built || seen.has(built.driveFileId)) continue;
        seen.add(built.driveFileId);
        validated.push(built);
      }
      return validated.length > 0 ? validated : null;
    } catch (_) {
      return null;
    }
  }

  start() {
    this.syncNow();
    this.startTimer();

    if (this.listenersBound) return;
    this.listenersBound = true;

    // Pause polling while tab is hidden; resume and sync if cooldown elapsed
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        this.stopTimer();
      } else {
        this.startTimer();
        if (Date.now() - this.lastSyncTime > MIN_COOLDOWN_MS) {
          this.syncNow();
        }
      }
    });

    // Window focus: only sync if cooldown elapsed and tab is visible
    window.addEventListener('focus', () => {
      if (!document.hidden && Date.now() - this.lastSyncTime > MIN_COOLDOWN_MS) {
        this.syncNow();
      }
    });
  }

  startTimer() {
    this.stopTimer();
    const delay = Math.min(this.pollInterval * Math.pow(1.5, this.consecutiveFailures), 300000);
    this.timer = setTimeout(() => {
      this.syncNow().finally(() => {
        if (!document.hidden) {
          this.startTimer();
        }
      });
    }, delay);
  }

  stopTimer() {
    if (this.timer) {
      clearTimeout(this.timer);
      this.timer = null;
    }
  }

  stop() {
    this.stopTimer();
  }

  async fetchTabCsv(tabName) {
    const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timeoutId = controller ? setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS) : null;
    try {
      const url = getTabCsvUrl(this.sheetId, tabName) + '&_t=' + Date.now();
      const res = await fetch(url, {
        cache: 'no-store',
        signal: controller ? controller.signal : undefined
      });
      if (!res.ok) {
        throw new Error(`HTTP ${res.status} for tab "${tabName}"`);
      }
      return await res.text();
    } finally {
      if (timeoutId) clearTimeout(timeoutId);
    }
  }

  parseTabRows(rows) {
    if (!rows || rows.length < 2) return [];
    const headerMap = detectHeaders(rows[0]);
    const tabVideos = [];

    for (let i = 1; i < rows.length; i++) {
      const row = rows[i];

      // 1. Identify Drive file ID (prefer detected Link column, fallback scan across row)
      let link = headerMap.link >= 0 ? (row[headerMap.link] || '').trim() : '';
      let fileId = extractDriveFileId(link);
      if (!fileId) {
        for (let c = 0; c < row.length; c++) {
          const val = (row[c] || '').trim();
          const extracted = extractDriveFileId(val);
          if (extracted && val.includes('http')) {
            link = val;
            fileId = extracted;
            break;
          }
        }
      }
      if (!fileId) continue;

      // 2. Identify approval status (strictly trust detected Status column when present)
      let rawDesignation = headerMap.status >= 0 ? (row[headerMap.status] || '').trim() : '';
      if (headerMap.status < 0 && !isUsableDesignation(rawDesignation)) {
        for (let c = 0; c < row.length; c++) {
          if (c === headerMap.title || c === headerMap.link || c === headerMap.device) continue;
          const val = (row[c] || '').trim();
          if (isUsableDesignation(val)) {
            rawDesignation = val;
            break;
          }
        }
      }
      if (!isUsableDesignation(rawDesignation)) continue;

      // 3. Identify category (Teach-back or Sentiment)
      let category = '';
      if (headerMap.category >= 0 && row[headerMap.category]) {
        category = normalizeCategory(row[headerMap.category]);
      } else {
        for (let c = 0; c < row.length; c++) {
          if (c === headerMap.title || c === headerMap.link || c === headerMap.status || c === headerMap.device) continue;
          const val = (row[c] || '').trim().toLowerCase();
          if (val.includes('teach') || val.includes('sentiment')) {
            category = normalizeCategory(val);
            break;
          }
        }
      }
      if (!category) category = 'Sentiment';

      // 4. Identify title (never clobber real titles containing words like "teach-back", never pick up Device column)
      let title = headerMap.title >= 0 ? (row[headerMap.title] || '').trim() : '';
      if (!title || title === link || isUsableDesignation(title) || isExactCategoryLabel(title)) {
        for (let c = 0; c < row.length; c++) {
          if (c === headerMap.link || c === headerMap.status || c === headerMap.category || c === headerMap.device) continue;
          const val = (row[c] || '').trim();
          if (!val || val === link || isUsableDesignation(val) || isExactCategoryLabel(val)) continue;
          if (val.includes('@') || /^\d{1,2}\/\d{1,2}\/\d{4}/.test(val)) continue;
          title = val;
          break;
        }
      }

      tabVideos.push({
        fileId,
        title: title || 'Stylus & Tablet Video',
        rawDesignation,
        category
      });
    }

    return tabVideos;
  }

  async syncNow() {
    if (this.isSyncing) return;
    this.isSyncing = true;
    this.lastSyncTime = Date.now();

    try {
      const settled = await Promise.allSettled(
        this.tabs.map(async (tabName) => {
          const csvText = await this.fetchTabCsv(tabName);
          return this.parseTabRows(parseCSV(csvText));
        })
      );

      let successfulTabs = 0;
      const seenFileIds = new Set();
      const liveVideos = [];

      for (const result of settled) {
        if (result.status !== 'fulfilled') {
          console.warn('SheetSync tab fetch failed:', result.reason?.message || result.reason);
          continue;
        }
        successfulTabs++;
        for (const item of result.value) {
          if (seenFileIds.has(item.fileId)) continue;
          seenFileIds.add(item.fileId);

          const video = buildVideoObject({
            fileId: item.fileId,
            title: item.title,
            designation: item.rawDesignation,
            category: item.category
          });
          if (video) liveVideos.push(video);
        }
      }

      if (successfulTabs === 0) {
        this.consecutiveFailures++;
        return;
      }

      this.consecutiveFailures = 0;

      // Guard: never wipe displayed videos if live sheet fetch returned 0 usable rows
      if (liveVideos.length === 0) {
        console.warn('SheetSync: Live fetch returned 0 usable videos. Retaining existing gallery videos.');
        return;
      }

      const signature = computeVideosSignature(liveVideos);
      if (this.lastSignature === signature) return;
      this.lastSignature = signature;

      try {
        localStorage.setItem(CACHE_STORAGE_KEY, JSON.stringify(liveVideos));
        localStorage.setItem(CACHE_SIG_KEY, signature);
      } catch (_) {}

      this.onUpdate(liveVideos);
    } catch (err) {
      this.consecutiveFailures++;
      console.warn('SheetSync note:', err.message);
    } finally {
      this.isSyncing = false;
    }
  }
}
