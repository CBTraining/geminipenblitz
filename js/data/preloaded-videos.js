/**
 * Stylus & Tablet Blitz - Preloaded Usable Videos Dataset
 * Synced snapshot of validated TabletFeed videos for zero-latency cold-start
 * and offline fallback before live Google Sheet sync completes.
 */

import { buildVideoObject, isUsableDesignation } from '../services/sheet-service.js?v=5.70.0';

const RAW_VIDEOS = [
  [
    "1Jlo0oCUjyClSd0RXhbnuXQ_BTKJRszGo",
    "Garrett Orem Stylus video",
    "Highlight",
    "Teach-back"
  ],
  [
    "1Tfs5NpvQIMwhH8bKMFhvZvWQJRtnlGEM",
    "Draw Your Dream Logo: Instant AI Designs with Gemini",
    "Approved",
    "Teach-back"
  ],
  [
    "12ryYVplzzif1ETCkisAMdX8WKPbyGJkq",
    "Turn Rough Doodles into Logos",
    "Approved",
    "Teach-back"
  ],
  [
    "1jdotrxcx6K1_PgJk_tzJdyf4pa6CmZpx",
    "Sketch to Reality: AI Design with Aiden",
    "Approved",
    "Teach-back"
  ],
  [
    "1qclG6yns9EtZ60HWlDOB74WOPJhJrnZB",
    "Turn Your Drawings into Apps with Gemini!",
    "Approved",
    "Teach-back"
  ],
  [
    "105epfmPKt-2Y-hgXVEPVq2gLm0pAIjyp",
    "How to Turn Your Tablet Hand Sketches into AI Logos!",
    "Approved",
    "Teach-back"
  ],
  [
    "1r-XDzhDUYxtBPApp4sLiSekAH68fTF8s",
    "Doodling with Gemini: Bringing S Pen Drawings to Life",
    "Approved",
    "Sentiment"
  ],
  [
    "199ddmnwle-rwpLykvtsOsdjPweCLA9X8",
    "I'm No Artist, But Watch Gemini Transform My Drawing",
    "Approved",
    "Teach-back"
  ],
  [
    "1aizTQyTknQOqYVcCLhv5ongb9PaFQ2_F",
    "Tablet blitz video 1 store 147",
    "Approved",
    "Teach-back"
  ],
  [
    "1xSkAyzGPqYqtdMwIOKNABd5VMp9hNHYk",
    "Broly shows off how to reimagine with a stylus and Gemini",
    "Highlight",
    "Teach-back"
  ],
  [
    "10hc4rtXl-b2dCm3DGOA26kUzLHfUxzV_",
    "Miguel turns ideas into logos with Gemini",
    "Highlight",
    "Teach-back"
  ],
  [
    "17DwWL14dyxZgQTSZMcesW6Q43n0gCcC7",
    "Stylus Blitz Store #147 Ariel",
    "Approved",
    "Teach-back"
  ],
  [
    "1sUS6cLar4cafzbqf0wBeGqVDP2diipxW",
    "Stylus Blitz Store #1051 Gary",
    "Approved",
    "Teach-back"
  ],
  [
    "191qlNh7ug-vSAA5ALxK_Cc_e2rywmDqw",
    "Reed adds a Xmas tree",
    "Approved",
    "Teach-back"
  ],
  [
    "1rTCc6B6gUPpaS9qhQYDaClbxwNiFiMhj",
    "Gemini on Android Tablet - from circles to plants!",
    "Approved",
    "Teach-back"
  ],
  [
    "1rjgp5UOKK-GjosB6m31yqpDeOMuef4gG",
    "Interior Decoration using Gemini ♊ on the.Samsung Galaxy S10 FE tablet with BBY 763 RSA Austin Fukuoka",
    "Approved",
    "Teach-back"
  ],
  [
    "1KXsCjBfT7o2psErVgVEt0WzI8NFm3zv7",
    "Only on Gemini!",
    "Approved",
    "Teach-back"
  ],
  [
    "10TKXN3k5lIzEF5o_bzqIQ34iC0RP7CaF",
    "Turn Your Rough Sketches Into Logos Instantly Using Gemini",
    "Approved",
    "Teach-back"
  ],
  [
    "1-kd0XZJknZL-Fh9usMrdK_s1TgUM8xIH",
    "Stylus Magic: Redesigning a Room in Seconds!",
    "Approved",
    "Teach-back"
  ]
];

export const PRELOADED_VIDEOS = RAW_VIDEOS
  .map(([fileId, title, designation, category]) =>
    buildVideoObject({ fileId, title, designation, category })
  )
  .filter(v => v && isUsableDesignation(v.designation));
