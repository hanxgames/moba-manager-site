/**
 * Site-wide behaviour (every page). Small and dependency-free.
 *  1. PLAY FREE: on iOS / Android the button links straight to the store; elsewhere it keeps #download.
 *  2. <details data-dismissable> menus close on Escape, outside click and link click.
 */

type Platform = 'ios' | 'android' | 'other';

function detectPlatform(): Platform {
  const ua = navigator.userAgent;
  if (/android/i.test(ua)) return 'android';
  // iPadOS reports itself as a Mac; touch support gives it away.
  if (/iphone|ipad|ipod/i.test(ua) || (/macintosh/i.test(ua) && navigator.maxTouchPoints > 1)) return 'ios';
  return 'other';
}

function routePlayFree(): void {
  const platform = detectPlatform();
  if (platform === 'other') return;
  document.querySelectorAll<HTMLAnchorElement>('a[data-play-free]').forEach((a) => {
    const url = a.dataset[platform];
    if (url) {
      a.href = url;
      a.rel = 'noopener';
    }
  });
}

function setupDismissable(): void {
  const menus = Array.from(document.querySelectorAll<HTMLDetailsElement>('details[data-dismissable]'));
  if (!menus.length) return;

  const closeAll = (except?: HTMLDetailsElement) => {
    menus.forEach((d) => {
      if (d !== except && d.open) d.open = false;
    });
  };

  menus.forEach((d) => {
    d.addEventListener('toggle', () => {
      if (d.open) closeAll(d);
    });
    d.addEventListener('click', (e) => {
      if ((e.target as Element).closest('a')) d.open = false;
    });
  });

  document.addEventListener('click', (e) => {
    const target = e.target as Node;
    menus.forEach((d) => {
      if (d.open && !d.contains(target)) d.open = false;
    });
  });

  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    const open = menus.find((d) => d.open);
    if (open) {
      open.open = false;
      open.querySelector('summary')?.focus();
    }
  });
}

routePlayFree();
setupDismissable();
