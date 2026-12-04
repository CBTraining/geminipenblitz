/**
 * GBblitz - Application Entry Point (ES Module)
 * Orchestrates modular components cleanly on DOMContentLoaded.
 */

import { VideoGalleryApp } from './components/video-gallery.js?v=5.63.0';
import { RetrowaveGridBackground } from './components/retrowave-grid.js?v=5.63.0';
import { ScrollLogoManager } from './components/scroll-logo.js?v=5.63.0';

document.addEventListener('DOMContentLoaded', () => {
  window.app = new VideoGalleryApp();
  window.latticeEngine = new RetrowaveGridBackground('lattice-canvas');
  window.scrollLogoManager = new ScrollLogoManager();
});
