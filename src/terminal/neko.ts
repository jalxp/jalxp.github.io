import { reducedMotion } from './store';

// a cat made of punctuation that follows the pointer, in the spirit of NEKO by
// Naoshi Watanabe. it is only decoration: hidden from screen readers and never
// in the way of a click. it stays with you from page to page until the tab closes.
const KEY = 'jaPortfolio:neko';
const NEAR = 54; // px it keeps between itself and the pointer

let el: HTMLElement | null = null;
let timer: ReturnType<typeof setInterval> | undefined;
let x = 0; let y = 0;
let goal = { x: 0, y: 0 };
let idle = 0; let happy = 0; let step = 0;

const flag = (on: boolean) => {
  try { if (on) sessionStorage.setItem(KEY, '1'); else sessionStorage.removeItem(KEY); } catch {}
};
export const nekoWanted = () => {
  try { return sessionStorage.getItem(KEY) === '1'; } catch { return false; }
};
export const nekoHere = () => !!el;

const follow = (e: PointerEvent) => { goal = { x: e.clientX, y: e.clientY }; };

function tick() {
  if (!el) return;
  const dx = goal.x - x; const dy = goal.y - y;
  const far = Math.hypot(dx, dy);
  let face = '=^.^=';
  if (happy > 0) { happy -= 1; face = '=^-^= ♥'; }
  else if (far > NEAR) {
    idle = 0; step += 1;
    // it runs when you are far away and walks the last bit
    const stride = Math.min(34, Math.max(9, far / 12));
    x += (dx / far) * stride; y += (dy / far) * stride;
    const tail = step % 2 ? '~' : '-';
    face = dx > 0 ? `${tail}(=^.^)` : `(^.^=)${tail}`;
  } else {
    idle += 1;
    if (idle > 60) face = idle % 20 < 10 ? '=-.-= z' : '=-.-= zZ';
    else if (idle > 40) face = '=^o^=';
  }
  x = Math.min(innerWidth - 70, Math.max(4, x));
  y = Math.min(innerHeight - 28, Math.max(4, y));
  if (el.textContent !== face) el.textContent = face;
  el.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px)`;
}

export function callNeko(): void {
  flag(true);
  if (el) return;
  el = document.createElement('div');
  el.setAttribute('aria-hidden', 'true');
  el.dataset.neko = '';
  el.style.cssText = 'position:fixed;left:0;top:0;z-index:9000;pointer-events:none;white-space:pre;'
    + 'font:600 15px/1.4 var(--mono-ui);color:var(--accent);text-shadow:0 0 3px var(--bg),0 0 3px var(--bg),0 0 6px var(--bg)';
  document.body.append(el);
  x = innerWidth - 90; y = innerHeight - 60;
  goal = { x, y };
  idle = 0;
  if (reducedMotion()) {
    // it sits in the corner and watches
    el.textContent = '=^.^=';
    el.style.transform = `translate(${x}px, ${y}px)`;
    return;
  }
  addEventListener('pointermove', follow, { passive: true });
  addEventListener('pointerdown', follow, { passive: true });
  timer = setInterval(() => { if (!document.hidden) tick(); }, 90);
}

export function sendNekoHome(): void {
  flag(false);
  clearInterval(timer);
  removeEventListener('pointermove', follow);
  removeEventListener('pointerdown', follow);
  el?.remove();
  el = null;
}

export function petNeko(): boolean {
  if (!el) return false;
  happy = 26; idle = 0;
  if (reducedMotion()) el.textContent = '=^-^= ♥';
  return true;
}
