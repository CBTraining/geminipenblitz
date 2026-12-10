/**
 * Stylus & Tablet Blitz - Video Card Component
 * Creates and renders individual video card elements for the gallery grid.
 * Version: 5.71.0
 */

import {
  escapeHtml,
  isHighlightedDesignation,
  getCategoryBadgeMeta
} from '../services/sheet-service.js?v=5.71.0';

/**
 * Creates an article element representing a video card.
 */
export function createVideoCard(video, index, { isPortrait = false, onPlay, onRatioDetected } = {}) {
  const isHighlight = isHighlightedDesignation(video.designation);
  const thumbBadgeHtml = isHighlight ? `
      <div class="thumb-badges">
        <span class="type-pill badge-highlight">
          ✦ HIGHLIGHTED
        </span>
      </div>` : '';

  const card = document.createElement('article');
  card.className = 'video-card ' +
    (isHighlight ? 'card-highlight ' : '') +
    (isPortrait ? 'is-portrait' : 'is-landscape');
  card.dataset.videoId = video.id;
  card.dataset.index = index;
  card.setAttribute('role', 'button');
  card.setAttribute('tabindex', '0');

  const badge = getCategoryBadgeMeta(video.category || video.wave);
  const safeId = escapeHtml(video.id);
  const safeThumb = escapeHtml(video.thumbnail);
  const safeTitle = escapeHtml(video.title);

  card.innerHTML = `
    <div class="video-thumb-wrap" id="thumb-wrap-${safeId}">
      <img
        class="video-thumb-img"
        src="${safeThumb}"
        alt="${safeTitle}"
        loading="${index < 6 ? 'eager' : 'lazy'}"
      />

      <!-- Hover Preview Slot -->
      <div class="preview-iframe-slot" id="preview-slot-${safeId}"></div>

      <!-- Centered Play Button Overlay -->
      <div class="video-play-overlay">
        <div class="video-play-btn-circle">
          <svg viewBox="0 0 24 24" fill="currentColor">
            <polygon points="5 3 19 12 5 21 5 3"></polygon>
          </svg>
        </div>
      </div>

      ${thumbBadgeHtml}

      <div class="hover-scrub-bar">
        <div class="hover-scrub-progress"></div>
      </div>
    </div>

    <div class="video-card-body">
      <h3 class="video-title" title="${safeTitle}">${safeTitle}</h3>
      <div class="video-meta-row">
        <span class="video-wave-tag video-category-tag" data-category="${badge.category}" data-wave="${badge.category}" style="${badge.style}">${badge.label}</span>
      </div>
    </div>
  `;

  if (typeof onPlay === 'function') {
    card.addEventListener('click', () => {
      onPlay(video.id);
    });

    card.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        onPlay(video.id);
      }
    });
  }

  // Dynamic aspect ratio detection and sequential thumbnail fallback ladder
  const thumbImg = card.querySelector('.video-thumb-img');
  if (thumbImg) {
    let step = 0;
    thumbImg.addEventListener('error', () => {
      step++;
      if (step === 1) {
        thumbImg.src = `https://lh3.googleusercontent.com/u/0/d/${encodeURIComponent(video.driveFileId)}=s800`;
      } else if (step === 2) {
        thumbImg.src = `https://lh3.googleusercontent.com/d/${encodeURIComponent(video.driveFileId)}=w800`;
      } else if (step === 3) {
        thumbImg.src = `https://drive.google.com/thumbnail?authuser=0&sz=w800&id=${encodeURIComponent(video.driveFileId)}`;
      } else {
        thumbImg.src = 'Graphic%20Assets/video-placeholder.svg';
      }
    });

    const detect = () => {
      if (!thumbImg.naturalWidth || !thumbImg.naturalHeight) return;
      if (thumbImg.src.includes('video-placeholder.svg')) return;
      const ratio = thumbImg.naturalWidth / thumbImg.naturalHeight;
      const isPort = ratio < 0.95;
      card.classList.toggle('is-portrait', isPort);
      card.classList.toggle('is-landscape', !isPort);
      video.thumbnail = thumbImg.src;
      if (typeof onRatioDetected === 'function') {
        onRatioDetected(ratio, isPort);
      }
    };
    if (thumbImg.complete && thumbImg.naturalWidth) {
      detect();
    }
    thumbImg.addEventListener('load', detect);
  }

  return card;
}
