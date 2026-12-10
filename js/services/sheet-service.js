/**
 * Stylus & Tablet Blitz - Google Sheet, CSV & Video Data Utilities
 * Single source of truth for designation validation, Drive ID extraction,
 * category normalization, video object construction, and HTML escaping.
 */

const DRIVE_ID_REGEX = /^[a-zA-Z0-9_-]{10,}$/;

/**
 * Strict approval validation rule:
 * ONLY videos explicitly marked "Approved", "Highlight", or "Highlighted" are usable.
 * Blank, "Runner Up", "Winner!", "Flagged", "Microphone Off", "Not Approved",
 * or any other status MUST NOT be shown.
 */
export function isUsableDesignation(designation) {
  if (!designation) return false;
  const clean = String(designation).trim().toLowerCase().replace(/[!.,]/g, '');
  return clean === 'approved' || clean === 'highlighted' || clean === 'highlight';
}

export function isHighlightedDesignation(designation) {
  if (!designation) return false;
  const clean = String(designation).trim().toLowerCase().replace(/[!.,]/g, '');
  return clean === 'highlighted' || clean === 'highlight';
}

export function normalizeCategory(val) {
  if (!val) return 'Sentiment';
  const clean = String(val).trim().toLowerCase();
  if (clean.includes('teach')) return 'Teach-back';
  if (clean.includes('sent')) return 'Sentiment';
  return 'Sentiment';
}

export function getCategoryBadgeMeta(category) {
  const isTeachBack = String(category || '').toLowerCase().includes('teach');
  return {
    isTeachBack,
    category: isTeachBack ? 'Teach-back' : 'Sentiment',
    label: isTeachBack ? 'TEACH-BACK' : 'SENTIMENT',
    style: isTeachBack
      ? 'background: #34a853 !important; color: #ffffff !important; border: none !important; font-weight: 700 !important; box-shadow: 0 2px 10px rgba(52, 168, 83, 0.42) !important;'
      : 'background: #4285f4 !important; color: #ffffff !important; border: none !important; font-weight: 700 !important; box-shadow: 0 2px 10px rgba(66, 133, 244, 0.38) !important;'
  };
}

/**
 * Extracts a validated Google Drive file ID from a URL or raw ID string.
 */
export function extractDriveFileId(input) {
  if (!input) return null;
  const val = String(input).trim();
  const match =
    val.match(/[?&]id=([a-zA-Z0-9_-]{10,})/) ||
    val.match(/\/file\/d\/([a-zA-Z0-9_-]{10,})/) ||
    val.match(/\/d\/([a-zA-Z0-9_-]{10,})/);
  const id = match ? match[1] : (DRIVE_ID_REGEX.test(val) ? val : null);
  return id && DRIVE_ID_REGEX.test(id) ? id : null;
}

/**
 * Canonical video object builder shared by preloaded dataset, cache hydration, and live sync.
 */
export function buildVideoObject({ fileId, title, designation, category }) {
  const safeId = extractDriveFileId(fileId);
  if (!safeId) return null;
  const cleanDesignation = String(designation || '').trim();
  const normCategory = normalizeCategory(category);
  const cleanTitle = String(title || '').trim() || 'Stylus & Tablet Video';
  const encodedId = encodeURIComponent(safeId);

  return {
    id: 'drive-' + safeId,
    driveFileId: safeId,
    title: cleanTitle,
    designation: cleanDesignation,
    type: cleanDesignation,
    wave: normCategory,
    category: normCategory,
    duration: 'HD',
    thumbnail: 'https://lh3.googleusercontent.com/d/' + encodedId + '=s800',
    videoUrl: 'https://drive.google.com/file/d/' + encodedId + '/preview',
    streamUrl: 'https://drive.google.com/uc?export=download&id=' + encodedId,
    driveUrl: 'https://drive.google.com/file/d/' + encodedId + '/view',
    description: normCategory + (cleanDesignation && !cleanDesignation.toLowerCase().includes('approved') ? ' • ' + cleanDesignation : '')
  };
}

/**
 * Deterministic signature used to avoid redundant DOM rebuilds when live data is unchanged.
 */
export function computeVideosSignature(videos) {
  if (!Array.isArray(videos) || videos.length === 0) return '';
  return videos
    .map(v => `${v.driveFileId}_${v.title}_${v.designation}_${v.category || v.wave || ''}`)
    .join('||');
}

export function escapeHtml(str) {
  if (str === null || str === undefined) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

// RFC-4180 compliant CSV parser with UTF-8 BOM stripping
export function parseCSV(rawText) {
  if (!rawText) return [];
  const text = String(rawText).replace(/^\uFEFF/, '');
  const rows = [];
  let currentRow = [];
  let currentField = '';
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    const nextChar = text[i + 1];

    if (char === '"') {
      if (inQuotes && nextChar === '"') {
        currentField += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (char === ',' && !inQuotes) {
      currentRow.push(currentField.trim());
      currentField = '';
    } else if ((char === '\r' || char === '\n') && !inQuotes) {
      if (char === '\r' && nextChar === '\n') i++;
      currentRow.push(currentField.trim());
      if (currentRow.some(f => f.length > 0)) rows.push(currentRow);
      currentRow = [];
      currentField = '';
    } else {
      currentField += char;
    }
  }
  if (currentField.length > 0 || currentRow.length > 0) {
    currentRow.push(currentField.trim());
    if (currentRow.some(f => f.length > 0)) rows.push(currentRow);
  }
  return rows;
}
