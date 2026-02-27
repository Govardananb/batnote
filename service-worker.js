/**
 * BAT NOTE — Service Worker
 * Strategy: Cache-First for all static assets.
 * On install: pre-cache all core assets.
 * On activate: delete stale caches from old versions.
 * On fetch: serve from cache, fall back to network, cache new responses.
 */

'use strict';

// ─── Cache Config ────────────────────────────────────────────────────────────
// Bump CACHE_VERSION whenever you deploy a new build to invalidate old caches.
const CACHE_VERSION = 'v1';
const CACHE_NAME    = `bat-note-${CACHE_VERSION}`;

/**
 * Core assets to pre-cache on install.
 * These must ALL succeed for the installation to complete.
 * The app will work fully offline once these are cached.
 */
const PRECACHE_ASSETS = [
  '/index.html',
  '/manifest.json',
  '/service-worker.js',
  '/icons/icon-72.png',
  '/icons/icon-96.png',
  '/icons/icon-128.png',
  '/icons/icon-144.png',
  '/icons/icon-152.png',
  '/icons/icon-192.png',
  '/icons/icon-384.png',
  '/icons/icon-512.png',
];

// ─── Install Event ────────────────────────────────────────────────────────────
// Pre-cache all core assets. skipWaiting() makes the new SW take over
// immediately rather than waiting for all tabs to close.
self.addEventListener('install', (event) => {
  console.log(`[SW] Installing cache: ${CACHE_NAME}`);
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      // addAll() fetches and caches everything atomically
      return cache.addAll(PRECACHE_ASSETS);
    }).then(() => {
      console.log('[SW] Pre-cache complete. Skipping wait.');
      // Take control immediately; don't wait for old SW to unload
      return self.skipWaiting();
    })
  );
});

// ─── Activate Event ──────────────────────────────────────────────────────────
// Remove all caches that don't match the current CACHE_NAME.
// This cleans up old version caches left behind after an update.
self.addEventListener('activate', (event) => {
  console.log(`[SW] Activating. Cleaning old caches...`);
  event.waitUntil(
    caches.keys().then((cacheNames) => {
      return Promise.all(
        cacheNames
          .filter((name) => name !== CACHE_NAME)
          .map((name) => {
            console.log(`[SW] Deleting old cache: ${name}`);
            return caches.delete(name);
          })
      );
    }).then(() => {
      console.log('[SW] Old caches cleaned. Claiming clients.');
      // Make this SW control all open tabs/pages right now
      return self.clients.claim();
    })
  );
});

// ─── Fetch Event ─────────────────────────────────────────────────────────────
// Cache-first strategy:
//   1. Check cache → serve immediately if found (fast, offline-capable).
//   2. Cache miss → fetch from network, cache the response, return it.
//   3. Network failure → gracefully fail (no crash).
//
// External CDN requests (Tailwind, Google Fonts) are cached on first load,
// and served from cache on subsequent offline visits.
self.addEventListener('fetch', (event) => {
  // Only handle GET requests; skip non-GET (POST, etc.)
  if (event.request.method !== 'GET') return;

  // Skip chrome-extension and other non-http(s) schemes
  const url = new URL(event.request.url);
  if (!url.protocol.startsWith('http')) return;

  event.respondWith(
    caches.match(event.request).then((cached) => {
      if (cached) {
        // ✓ Cache hit — return immediately (even offline)
        return cached;
      }

      // ✗ Cache miss — fetch from network and cache the result
      return fetch(event.request).then((networkResponse) => {
        // Only cache valid responses (not errors, not opaque CDN errors)
        if (
          networkResponse &&
          networkResponse.status === 200 &&
          networkResponse.type !== 'error'
        ) {
          // Clone the response: one goes to the cache, one to the page
          const toCache = networkResponse.clone();
          caches.open(CACHE_NAME).then((cache) => {
            cache.put(event.request, toCache);
          });
        }
        return networkResponse;
      }).catch(() => {
        // Network completely unavailable — nothing more we can do for this request.
        // index.html itself is already in cache so the app still loads.
        console.warn(`[SW] Network unavailable for: ${event.request.url}`);
      });
    })
  );
});
