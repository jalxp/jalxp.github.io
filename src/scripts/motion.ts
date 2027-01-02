// the small movements around the site. each one plays when it comes into view and
// then rests; the turning pages on the shelf go on, so they have a pause button.
// if the visitor asked for less motion, none of this starts.
const still = window.matchMedia('(prefers-reduced-motion: reduce)');
const root = document.documentElement;

// --- captions, statuses, the LIVE light
const moving = (el: Element) => el.getAnimations({ subtree: true }).some((a) => a.playState === 'running');
function play(el: HTMLElement) {
  el.classList.remove('wait', 'play');
  void el.offsetWidth; // start from the beginning
  el.classList.add('play');
}

if (!still.matches) {
  const seen = new IntersectionObserver((entries) => {
    for (const e of entries) {
      if (!e.isIntersecting) continue;
      seen.unobserve(e.target);
      play(e.target as HTMLElement);
    }
  }, { threshold: .9 });

  document.querySelectorAll<HTMLElement>('[data-play]').forEach((el) => {
    seen.observe(el);
    // a caption would vanish under the pointer, so those play only once
    if (el.dataset.play === 'once') { el.classList.add('wait'); return; }
    const area = el.closest('li, .pr, .mp') ?? el;
    const again = () => { if (!still.matches && !moving(el)) play(el); };
    area.addEventListener('pointerenter', (e) => { if ((e as PointerEvent).pointerType === 'mouse') again(); });
    area.addEventListener('focusin', again);
  });
}

// --- the shelf: one book turns two pages, then the next one does
const KEY = 'jaPortfolio:prefs';
const prefs = (): Record<string, unknown> => {
  try { return JSON.parse(localStorage.getItem(KEY) || '{}'); } catch { return {}; }
};

const button = document.querySelector<HTMLButtonElement>('[data-shelf-pause]');
const shelf = button?.closest<HTMLElement>('.mp');
if (button && shelf) {
  const books = [...shelf.querySelectorAll<HTMLElement>('.book')];
  let at = 0;
  let inView = false;
  let paused = prefs().pages === false;
  const turning = () => shelf.querySelector('.book.turn');
  const next = () => {
    if (!books.length || !inView || paused || still.matches || turning()) return;
    books[at++ % books.length].classList.add('turn');
  };
  const show = () => {
    button.hidden = still.matches || !books.length;
    button.setAttribute('aria-pressed', String(paused));
    if (paused || still.matches) turning()?.classList.remove('turn');
    else next();
  };
  shelf.addEventListener('animationend', (e) => {
    const book = (e.target as Element).closest('.book');
    if (!book) return;
    book.classList.remove('turn');
    next();
  });
  button.addEventListener('click', () => {
    paused = !paused;
    try { localStorage.setItem(KEY, JSON.stringify({ ...prefs(), pages: !paused })); } catch {}
    show();
  });
  still.addEventListener('change', show);
  new IntersectionObserver(([e]) => { inView = e.isIntersecting; next(); }).observe(shelf);
  show();
}

// --- another colour: the whole screen wobbles, like a crt after "degauss"
let accent = root.dataset.accent;
let settle: ReturnType<typeof setTimeout> | undefined;
new MutationObserver(() => {
  if (root.dataset.accent === accent) return;
  accent = root.dataset.accent;
  if (still.matches) return;
  // the page bends around the middle of the screen, not around its own middle
  root.style.setProperty('--eye', `${window.scrollY + window.innerHeight / 2}px`);
  root.classList.remove('degauss');
  void root.offsetWidth;
  root.classList.add('degauss');
  clearTimeout(settle);
  settle = setTimeout(() => root.classList.remove('degauss'), 650);
}).observe(root, { attributes: true, attributeFilter: ['data-accent'] });
