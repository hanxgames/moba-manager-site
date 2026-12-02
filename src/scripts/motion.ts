/**
 * Home-page motion. Rules: only transform and opacity change, nothing shifts layout, nothing hides content that
 * would stay hidden without this script, and prefers-reduced-motion turns all of it off.
 * Each setup function is idempotent per element and cheap when its section is off screen.
 */

const reduceMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const clamp = (v: number, min = 0, max = 1) => Math.min(max, Math.max(min, v));

/** Run `fn` at most once per frame while `target` is on screen, on scroll and resize. */
function onScrollWhileVisible(target: Element, fn: () => void): void {
  let raf = 0;
  let visible = false;
  const tick = () => {
    raf = 0;
    fn();
  };
  const request = () => {
    if (visible && !raf) raf = requestAnimationFrame(tick);
  };
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    request();
  }).observe(target);
  window.addEventListener('scroll', request, { passive: true });
  window.addEventListener('resize', request, { passive: true });
}

/* ---------- hero parallax: scroll + pointer ---------- */

export function setupHeroParallax(): void {
  if (reduceMotion()) return;
  const hero = document.querySelector<HTMLElement>('[data-hero]');
  if (!hero || hero.dataset.motion) return;
  hero.dataset.motion = 'on';

  const sky = hero.querySelector<HTMLElement>('[data-parallax]');
  const skySpeed = Number(sky?.dataset.parallax ?? 0);
  const layers = Array.from(hero.querySelectorAll<HTMLElement>('[data-depth]')).map((el) => ({
    el,
    depth: Number(el.dataset.depth ?? 0),
  }));

  let tx = 0;
  let ty = 0;
  let px = 0;
  let py = 0;
  let raf = 0;
  let visible = true;

  const frame = () => {
    raf = 0;
    px += (tx - px) * 0.08;
    py += (ty - py) * 0.08;
    const s = Math.min(window.scrollY, hero.offsetHeight);
    if (sky) sky.style.transform = `translate3d(0, ${(s * skySpeed).toFixed(1)}px, 0)`;
    for (const { el, depth } of layers) {
      const x = px * depth * 16;
      const y = py * depth * 12 - s * depth * 0.08;
      el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`;
    }
    if (Math.abs(tx - px) > 0.002 || Math.abs(ty - py) > 0.002) request();
  };
  const request = () => {
    if (visible && !raf) raf = requestAnimationFrame(frame);
  };

  window.addEventListener('scroll', request, { passive: true });
  if (window.matchMedia('(pointer: fine)').matches) {
    hero.addEventListener('pointermove', (e) => {
      const r = hero.getBoundingClientRect();
      tx = (e.clientX - r.left) / r.width - 0.5;
      ty = (e.clientY - r.top) / r.height - 0.5;
      request();
    });
    hero.addEventListener('pointerleave', () => {
      tx = 0;
      ty = 0;
      request();
    });
  }
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    request();
  }).observe(hero);
}

/* ---------- reveal on enter ---------- */

/**
 * Elements marked [data-reveal] that are below the fold when this runs fade and rise in as they enter.
 * Elements already on screen are left alone, so nothing visible ever blinks out.
 * [data-reveal-group] staggers its [data-reveal] children.
 */
export function setupReveal(): void {
  if (reduceMotion() || !('IntersectionObserver' in window)) return;
  const items = Array.from(document.querySelectorAll<HTMLElement>('[data-reveal]:not(.reveal-in)'));
  if (!items.length) return;

  const io = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        const el = entry.target as HTMLElement;
        el.classList.add('reveal-in');
        el.classList.remove('reveal-armed');
        io.unobserve(el);
      }
    },
    { rootMargin: '0px 0px -6% 0px' },
  );

  const fold = window.innerHeight;
  const tops = items.map((el) => el.getBoundingClientRect().top);
  items.forEach((el, i) => {
    if (tops[i] < fold) return;
    const group = el.closest('[data-reveal-group]');
    if (group) {
      const index = Array.from(group.querySelectorAll('[data-reveal]')).indexOf(el);
      el.style.setProperty('--reveal-delay', `${Math.min(index, 6) * 0.08}s`);
    }
    el.classList.add('reveal-armed');
    io.observe(el);
  });
}

/* ---------- count-up numbers ---------- */

/** [data-count="40"] counts up from 0 when it enters (only if it starts below the fold). */
export function setupCounters(): void {
  if (reduceMotion()) return;
  const items = Array.from(document.querySelectorAll<HTMLElement>('[data-count]'));
  const fold = window.innerHeight;
  const io = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        const el = entry.target as HTMLElement;
        io.unobserve(el);
        const target = Number(el.dataset.count);
        const final = el.dataset.final ?? String(target);
        const start = performance.now();
        const duration = 1300;
        const step = (now: number) => {
          const p = clamp((now - start) / duration);
          const eased = 1 - Math.pow(1 - p, 3);
          el.textContent = p < 1 ? String(Math.round(target * eased)) : final;
          if (p < 1) requestAnimationFrame(step);
        };
        requestAnimationFrame(step);
      }
    },
    { threshold: 0.6 },
  );
  for (const el of items) {
    if (el.getBoundingClientRect().top < fold) continue;
    el.dataset.final = el.textContent ?? '';
    el.textContent = '0';
    io.observe(el);
  }
}

/* ---------- career: sky from dawn to night, gold line fills ---------- */

export function setupCareer(): void {
  if (reduceMotion()) return;
  const section = document.querySelector<HTMLElement>('[data-career]');
  if (!section || section.dataset.motion) return;
  section.dataset.motion = 'on';

  const path = section.querySelector<HTMLElement>('[data-career-path]');
  const fill = section.querySelector<HTMLElement>('[data-career-fill]');
  const skies = Array.from(section.querySelectorAll<HTMLElement>('[data-sky]'));
  const steps = Array.from(section.querySelectorAll<HTMLElement>('[data-step]'));
  if (!path || !fill) return;

  const update = () => {
    const vh = window.innerHeight;
    const line = vh * 0.62;
    const pr = path.getBoundingClientRect();
    const p = clamp((line - pr.top) / pr.height);
    fill.style.transform = `scaleY(${p.toFixed(4)})`;

    const sr = section.getBoundingClientRect();
    const sp = clamp((vh - sr.top) / (sr.height + vh));
    const last = skies.length - 1;
    skies.forEach((sky, i) => {
      const o = i === 0 ? 1 : clamp(sp * last - (i - 1));
      sky.style.opacity = o.toFixed(3);
    });

    for (const step of steps) {
      const r = step.getBoundingClientRect();
      step.classList.toggle('is-lit', r.top + 28 < line);
    }
  };

  section.classList.add('career--live');
  update();
  onScrollWhileVisible(section, update);
}
