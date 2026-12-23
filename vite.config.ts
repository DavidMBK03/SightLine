import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import {defineConfig, type Plugin} from 'vite';

/**
 * Generates a self-contained Service Worker (dist/sw.js) after every production build.
 * Precaches every compiled JS/CSS/HTML/SVG/PNG/manifest asset using strictly relative
 * URLs so scope and asset caching resolve cleanly under /SightLine/ on GitHub Pages.
 */
function sightlineServiceWorkerPlugin(): Plugin {
  return {
    name: 'generate-sightline-sw',
    apply: 'build',
    closeBundle(error?: Error): void {
      if (error) return;
      const distDir = path.resolve(__dirname, 'dist');
      if (!fs.existsSync(distDir)) return;

      const collected = new Set<string>(['./', './index.html']);
      const walk = (dir: string, relBase: string) => {
        for (const entry of fs.readdirSync(dir, {withFileTypes: true})) {
          const full = path.join(dir, entry.name);
          const rel = relBase ? `${relBase}/${entry.name}` : entry.name;

          // Exclude chat attachments, screenshots, og-image.png, source maps, and sw.js itself
          if (rel === 'sw.js') continue;
          if (rel === 'og-image.png') continue;
          if (rel.startsWith('assets/aistudio')) continue;
          if (rel.startsWith('screenshots')) continue;

          if (entry.isDirectory()) {
            walk(full, rel);
          } else if (/\.(html|js|css|svg|png|ico|webmanifest|woff|woff2)$/i.test(entry.name)) {
            collected.add(`./${rel}`);
          }
        }
      };

      walk(distDir, '');
      const precacheAssets = Array.from(collected).sort();

      // Content-based cache version hash so any update invalidates stale caches cleanly
      const hasher = crypto.createHash('sha256');
      for (const rel of precacheAssets) {
        if (rel === './') continue;
        const full = path.join(distDir, rel.slice(2));
        if (fs.existsSync(full) && fs.statSync(full).isFile()) {
          hasher.update(rel);
          hasher.update(fs.readFileSync(full));
        }
      }
      const versionHash = hasher.digest('hex').slice(0, 12);
      const cacheName = `sightline-cache-${versionHash}`;

      const swSource = `/* SightLine Service Worker — auto-generated at build time */
const CACHE_PREFIX = 'sightline-cache-';
const CACHE_NAME = '${cacheName}';
const PRECACHE_ASSETS = ${JSON.stringify(precacheAssets, null, 2)};

function toScopedUrl(relPath) {
  return new URL(relPath, self.registration.scope).href;
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      const urls = PRECACHE_ASSETS.map(toScopedUrl);
      return cache.addAll(urls);
    }).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((key) => key.startsWith(CACHE_PREFIX) && key !== CACHE_NAME)
          .map((key) => caches.delete(key))
      )
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // Navigation requests: network-first with 3s timeout fallback to cached index.html offline
  if (request.mode === 'navigate') {
    event.respondWith(
      new Promise((resolve) => {
        let settled = false;
        const fallback = () =>
          caches.match(toScopedUrl('./index.html')).then((cached) =>
            cached || caches.match(toScopedUrl('./'))
          );

        const timer = setTimeout(() => {
          fallback().then((cached) => {
            if (!settled && cached) {
              settled = true;
              resolve(cached);
            }
          });
        }, 3000);

        fetch(request)
          .then((response) => {
            clearTimeout(timer);
            if (response && response.ok) {
              const copy = response.clone();
              caches.open(CACHE_NAME).then((cache) => {
                cache.put(toScopedUrl('./index.html'), copy);
              });
            }
            if (!settled) {
              settled = true;
              resolve(response);
            }
          })
          .catch(() => {
            clearTimeout(timer);
            if (!settled) {
              fallback().then((cached) => {
                settled = true;
                resolve(cached || Response.error());
              });
            }
          });
      })
    );
    return;
  }

  // Only cache same-scope static application assets
  if (!url.href.startsWith(self.registration.scope)) return;

  // Cache-first strategy for static application assets
  event.respondWith(
    caches.match(request).then((cached) => {
      if (cached) return cached;

      return fetch(request).then((response) => {
        if (!response || response.status !== 200 || response.type !== 'basic') {
          return response;
        }
        const copy = response.clone();
        caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
        return response;
      });
    })
  );
});
`;

      fs.writeFileSync(path.join(distDir, 'sw.js'), swSource, 'utf8');
    },
  };
}

export default defineConfig(() => {
  return {
    base: './',
    plugins: [
      react(),
      tailwindcss(),
      // Copies src/assets into dist/ so root-relative URLs like
      // "/src/assets/images/..." (e.g. generate_image output) still resolve
      // in production builds. Do not remove.
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(__dirname, 'dist');
          const srcAssets = path.resolve(__dirname, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, {recursive: true, force: true});
          }
        },
      },
      sightlineServiceWorkerPlugin(),
    ],
    // Pre-bundle pre-installed React hook libraries at boot so lazy discovery
    // with HMR disabled cannot split React across mismatched .vite/deps hashes.
    optimizeDeps: {
      include: ['react', 'react-dom', 'react-dom/client', 'lucide-react'],
    },
    resolve: {
      dedupe: ['react', 'react-dom'],
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
