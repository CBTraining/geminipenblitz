/**
 * Stylus & Tablet Blitz - Video Gallery Application
 * Coordinates highlighted carousel, video grid, category filters, debounced live search,
 * non-flickering live updates, and theater modal playback.
 */

import { PRELOADED_VIDEOS } from '../data/preloaded-videos.js?v=5.72.0';
import { KNOWN_ASPECT_RATIOS } from '../data/aspect-ratios.js?v=5.72.0';
import { HighlightCarousel } from './carousel.js?v=5.72.0';
import { TheaterModal } from './theater-modal.js?v=5.72.0';
import { HoverPreviewManager } from './hover-preview.js?v=5.72.0';
import { createVideoCard } from './video-card.js?v=5.72.0';
import { SheetSyncService } from '../services/live-sync.js?v=5.72.0';
import {
  isUsableDesignation,
  isHighlightedDesignation,
  computeVideosSignature
} from '../services/sheet-service.js?v=5.72.0';

export class VideoGalleryApp {
  constructor() {
    const cached = SheetSyncService.getCachedVideos();
    const rawVideos = (cached && cached.length > 0) ? cached : PRELOADED_VIDEOS;
    this.videos = rawVideos.filter(v => isUsableDesignation(v.designation));
    this.renderedSignature = computeVideosSignature(this.videos);
    this.activeWave = 'all';
    this.searchQuery = '';
    this.searchDebounceTimer = null;
    this.currentModalIndex = -1;
    this.activeModalList = [];

    // Calibrated aspect ratios dictionary & desktop hover preview manager
    this.aspectRatioCache = { ...KNOWN_ASPECT_RATIOS };
    this.hoverPreviewManager = new HoverPreviewManager({ delayMs: 350 });
    this.cardRevealObserver = null;

    this.initElements();

    // 1. Initialize Sub-Components
    this.carousel = new HighlightCarousel({
      onPlayVideo: (videoId) => this.openTheaterModal(videoId, { preferAllVideos: true }),
      hoverPreviewManager: this.hoverPreviewManager,
      aspectRatioCache: this.aspectRatioCache
    });

    this.modal = new TheaterModal({
      onNavigate: (direction) => this.navigateTheater(direction)
    });

    this.syncService = new SheetSyncService({
      onUpdate: (liveVideos) => this.handleLiveUpdate(liveVideos)
    });

    // 2. Initialize Gallery
    this.carousel.setVideos(this.extractHighlightedVideos(this.videos));
    this.initGallery();
    this.initEventListeners();
    this.updateWaveCounts();
    this.syncService.start();
  }

  initElements() {
    this.videoGrid = document.getElementById('video-grid');
    this.videoSearchInput = document.getElementById('video-search-input');
    this.waveFilters = document.getElementById('wave-filters');
    this.videoCountBadge = document.getElementById('video-count-badge');
    this.emptyState = document.getElementById('empty-state');
    this.stickyHeader = document.getElementById('gallery-sticky-header');
    this.stickySentinel = document.getElementById('gallery-sticky-sentinel');
  }

  extractHighlightedVideos(videoList) {
    if (!videoList || videoList.length === 0) return [];
    return videoList.filter(v => isHighlightedDesignation(v.designation));
  }

  handleLiveUpdate(liveVideos) {
    if (!liveVideos || liveVideos.length === 0) return;
    const validated = liveVideos.filter(v => isUsableDesignation(v.designation));
    if (validated.length === 0) return;

    // Skip redundant DOM rebuilds when live data matches what is already rendered
    const nextSignature = computeVideosSignature(validated);
    if (nextSignature === this.renderedSignature) return;

    this.renderedSignature = nextSignature;
    this.videos = validated;
    this.carousel.setVideos(this.extractHighlightedVideos(this.videos));
    this.updateWaveCounts();
    this.renderVideoGrid();
  }

  initGallery() {
    this.renderVideoGrid();
    this.initStickyHeader();
  }

  getFilteredVideos() {
    const active = (this.activeWave || 'all').toLowerCase();
    const q = this.searchQuery.toLowerCase().trim();

    return this.videos.filter(video => {
      if (!isUsableDesignation(video.designation)) return false;
      const cat = (video.category || video.wave || '').toLowerCase();

      let matchesFilter = active === 'all';
      if (!matchesFilter) {
        if (active.includes('teach')) {
          matchesFilter = cat.includes('teach');
        } else if (active.includes('sent')) {
          matchesFilter = cat.includes('sent');
        } else {
          matchesFilter = cat === active;
        }
      }
      if (!matchesFilter) return false;

      if (!q) return true;
      return (
        video.title.toLowerCase().includes(q) ||
        cat.includes(q) ||
        video.designation.toLowerCase().includes(q)
      );
    });
  }

  renderVideoGrid() {
    if (!this.videoGrid) return;
    if (this.hoverPreviewManager) this.hoverPreviewManager.stopActive();
    const filtered = this.getFilteredVideos();
    const currentLabel = this.activeWave === 'all'
      ? 'All Videos'
      : (this.activeWave.toLowerCase().includes('teach') ? 'Teach-back' : 'Sentiment');

    if (filtered.length === 0) {
      this.videoGrid.innerHTML = '';
      if (this.emptyState) {
        this.emptyState.style.display = 'block';
        const p = this.emptyState.querySelector('p');
        if (p) {
          p.textContent = this.videos.length === 0
            ? 'Awaiting approved video submissions from the Google Sheet.'
            : 'Try adjusting your search terms or selecting another category.';
        }
      }
      if (this.videoCountBadge) {
        this.videoCountBadge.textContent = this.videos.length === 0
          ? '0 videos approved'
          : 'No videos found in ' + currentLabel;
      }
      return;
    }

    if (this.emptyState) this.emptyState.style.display = 'none';
    if (this.videoCountBadge) {
      this.videoCountBadge.textContent = 'Showing ' + filtered.length + ' of ' + this.videos.length + ' videos in ' + currentLabel;
    }

    this.videoGrid.innerHTML = '';
    const fragment = document.createDocumentFragment();

    if (this.cardRevealObserver) {
      this.cardRevealObserver.disconnect();
    }

    if ('IntersectionObserver' in window) {
      this.cardRevealObserver = new IntersectionObserver((entries) => {
        entries.forEach(entry => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-revealed');
            this.cardRevealObserver.unobserve(entry.target);
          }
        });
      }, {
        root: null,
        rootMargin: '0px 0px -25px 0px',
        threshold: 0.04
      });
    }

    filtered.forEach((video, index) => {
      const cachedRatio = this.aspectRatioCache[video.driveFileId];
      const isPortrait = typeof cachedRatio === 'number' && cachedRatio < 0.95;

      const card = createVideoCard(video, index, {
        isPortrait,
        onPlay: (id) => this.openTheaterModal(id),
        onRatioDetected: (ratio, isPort) => {
          this.aspectRatioCache[video.driveFileId] = ratio;
          video.isPortrait = isPort;
          video.aspectRatio = ratio;
        }
      });

      if (this.hoverPreviewManager) {
        this.hoverPreviewManager.attach(card, video);
      }

      if (this.cardRevealObserver) {
        this.cardRevealObserver.observe(card);
      } else {
        card.classList.add('is-revealed');
      }

      fragment.appendChild(card);
    });

    this.videoGrid.appendChild(fragment);
  }

  openTheaterModal(videoId, { preferAllVideos = false } = {}) {
    if (this.hoverPreviewManager) this.hoverPreviewManager.stopActive();

    const filtered = this.getFilteredVideos();
    let list = preferAllVideos ? this.videos : filtered;
    let index = list.findIndex(v => v.id === videoId);

    // Fallback to full video list so highlighted carousel clicks always open even when filtered
    if (index === -1) {
      list = this.videos;
      index = list.findIndex(v => v.id === videoId);
    }
    if (index === -1) return;

    this.activeModalList = list;
    this.currentModalIndex = index;
    const video = list[index];

    let aspect = this.aspectRatioCache[video.driveFileId];
    if (!aspect && this.videoGrid) {
      const safeVideoId = (typeof CSS !== 'undefined' && CSS.escape)
        ? CSS.escape(video.id)
        : String(video.id).replace(/["\\]/g, '\\$&');
      const card = this.videoGrid.querySelector(`[data-video-id="${safeVideoId}"]`);
      const thumb = card ? card.querySelector('.video-thumb-img') : null;
      if (thumb && thumb.naturalWidth && thumb.naturalHeight && !thumb.src.includes('video-placeholder.svg')) {
        aspect = thumb.naturalWidth / thumb.naturalHeight;
        this.aspectRatioCache[video.driveFileId] = aspect;
      }
    }
    this.modal.open(video, aspect || 1.7778);
  }

  closeTheaterModal() {
    this.modal.close();
  }

  navigateTheater(direction) {
    const list = (this.activeModalList && this.activeModalList.length > 0)
      ? this.activeModalList
      : this.getFilteredVideos();
    if (list.length === 0) return;
    const newIndex = (this.currentModalIndex + direction + list.length) % list.length;
    this.openTheaterModal(list[newIndex].id, { preferAllVideos: list === this.videos });
  }

  updateWaveCounts() {
    if (!this.waveFilters) return;
    const pills = this.waveFilters.querySelectorAll('.filter-pill');
    pills.forEach(btn => {
      const cat = (btn.dataset.category || btn.dataset.wave || '').toLowerCase();
      if (cat === 'all') btn.textContent = 'All Videos';
      else if (cat.includes('teach')) btn.textContent = 'Teach-back';
      else if (cat.includes('sent') || cat.includes('wave')) btn.textContent = 'Sentiment';
    });
  }

  initEventListeners() {
    if (this.videoSearchInput) {
      this.videoSearchInput.addEventListener('input', (e) => {
        const nextQuery = e.target.value;
        if (this.searchDebounceTimer) {
          clearTimeout(this.searchDebounceTimer);
        }
        this.searchDebounceTimer = setTimeout(() => {
          this.searchDebounceTimer = null;
          if (this.searchQuery !== nextQuery) {
            this.searchQuery = nextQuery;
            this.renderVideoGrid();
          }
        }, 120);
      });
    }

    if (this.waveFilters) {
      this.waveFilters.addEventListener('click', (e) => {
        const btn = e.target.closest('.filter-pill');
        if (!btn) return;
        this.waveFilters.querySelectorAll('.filter-pill').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        this.activeWave = btn.dataset.category || btn.dataset.wave || 'all';
        this.renderVideoGrid();
      });
    }
  }

  initStickyHeader() {
    if (!this.stickyHeader || !this.stickySentinel) return;

    let currentlyStuck = false;
    let rafPending = false;
    let cachedDockedHeight = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--docked-header-height')) || (window.innerWidth <= 640 ? 76 : 94);

    const refreshDockedHeight = () => {
      cachedDockedHeight = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--docked-header-height')) || (window.innerWidth <= 640 ? 76 : 94);
    };

    const updateStuck = () => {
      rafPending = false;
      const top = this.stickySentinel.getBoundingClientRect().top;
      // 24px hysteresis deadband prevents rapid boundary toggling
      const nextStuck = currentlyStuck
        ? top <= (cachedDockedHeight + 24)
        : top <= cachedDockedHeight;

      if (nextStuck !== currentlyStuck) {
        currentlyStuck = nextStuck;
        this.stickyHeader.classList.toggle('is-stuck', currentlyStuck);
      }
    };

    const scheduleUpdate = () => {
      if (!rafPending) {
        rafPending = true;
        requestAnimationFrame(updateStuck);
      }
    };

    window.addEventListener('scroll', scheduleUpdate, { passive: true });
    window.addEventListener('resize', () => {
      refreshDockedHeight();
      scheduleUpdate();
    }, { passive: true });
    updateStuck();
  }
}
