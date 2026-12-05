/** Registers the service worker (production builds only) and shows an "update available" toast. */
export function registerServiceWorker(): void {
  if (
    !import.meta.env.PROD ||
    typeof navigator === 'undefined' ||
    !('serviceWorker' in navigator)
  ) {
    return;
  }
  window.addEventListener('load', () => {
    navigator.serviceWorker
      .register('/sw.js', { scope: '/' })
      .then((reg) => {
        const offer = (w: ServiceWorker) => {
          if (navigator.serviceWorker.controller) showUpdateToast(w);
        };
        if (reg.waiting) offer(reg.waiting);
        reg.addEventListener('updatefound', () => {
          const w = reg.installing;
          w?.addEventListener('statechange', () => {
            if (w.state === 'installed') offer(w);
          });
        });
        // Let the worker cache every build file this page loaded (including lazy chunks).
        void navigator.serviceWorker.ready.then((r) => {
          const urls = performance
            .getEntriesByType('resource')
            .map((e) => new URL(e.name).pathname)
            .filter((p) => p.startsWith('/assets/'));
          r.active?.postMessage({ type: 'CACHE_URLS', urls });
        });
      })
      .catch(() => undefined);
  });
}

function showUpdateToast(w: ServiceWorker): void {
  if (document.getElementById('sw-update')) return;
  const el = document.createElement('div');
  el.id = 'sw-update';
  el.style.cssText =
    'position:fixed;left:50%;bottom:18px;transform:translateX(-50%);z-index:9999;display:flex;gap:10px;align-items:center;padding:8px 14px;border-radius:10px;background:#14213d;color:#fff;font:600 13px system-ui,sans-serif;border:1px solid #f59e0b';
  const t = document.createElement('span');
  t.textContent = 'নতুন সংস্করণ এসেছে · New version available';
  const b = document.createElement('button');
  b.textContent = 'Reload';
  b.style.cssText =
    'padding:4px 10px;border-radius:6px;border:0;background:#f59e0b;font-weight:700;cursor:pointer';
  b.onclick = () => {
    navigator.serviceWorker.addEventListener('controllerchange', () => location.reload());
    w.postMessage({ type: 'SKIP_WAITING' });
  };
  el.append(t, b);
  document.body.appendChild(el);
}
