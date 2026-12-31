// every letter you can see on the page comes loose, falls, and turns into rain.
// the page itself is never touched: its letters are hidden with one class, copies
// of them are drawn on top, and at the end each copy goes back to where it was.

interface Letter {
  c: string;
  font: string;
  colour: string;
  /** where it belongs */
  hx: number; hy: number;
  x: number; y: number;
  /** height of one step down */
  row: number;
  /** rows a tick */
  v: number;
  /** what is left of a step */
  part: number;
  /** tick at which it lets go */
  at: number;
  state: 'home' | 'falling' | 'gone';
  /** it went round once, and is only rain now */
  rain: boolean;
}

const GLYPHS = 'ｱｲｳｴｵｶｷｸｹｺｻｼｽｾｿﾀﾁﾂﾃﾄﾅﾆﾇﾈﾉﾊﾋﾌﾍﾎﾏﾐﾑﾒﾓﾔﾕﾖﾗﾘﾙﾚﾛﾜﾝ0123456789';
const glyph = () => GLYPHS[Math.floor(Math.random() * GLYPHS.length)];
const TICK = 50;      // ms
const LET_GO = 76;    // ticks until the last letter has let go
const WAY_BACK = 900; // ms

const STYLE = `
html.falling body > :not(.fall, [data-neko]), html.falling body > :not(.fall, [data-neko]) * {
  -webkit-text-fill-color: transparent !important; text-shadow: none !important;
}
html.falling .rainbow :is(.tt, a) { background: none !important; }
.fall {
  position: fixed; inset: 0; width: 100%; height: 100%; max-width: none; max-height: none;
  margin: 0; padding: 0; border: 0; background: none; overflow: hidden; touch-action: none; cursor: pointer;
}
.fall::backdrop { background: none; }
.fall canvas { position: absolute; inset: 0; width: 100%; height: 100%; }
.fall button {
  position: absolute; left: 50%; bottom: 24px; transform: translateX(-50%);
  min-height: 44px; padding: 0 18px; white-space: nowrap;
  font: 15px/1.4 var(--mono-ui); color: var(--accent); background: var(--panel);
  border: 1px solid var(--accent); border-radius: 4px; cursor: pointer;
}`;

/** every letter that can be seen right now, with its place, font and colour */
function collect(g: CanvasRenderingContext2D, accent: string): Letter[] {
  const letters: Letter[] = [];
  const looks = new Map<Element, { font: string; colour: string; size: number; upper: boolean; up: number; down: number } | null>();
  const range = document.createRange();
  const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);

  const look = (el: Element) => {
    if (looks.has(el)) return looks.get(el);
    const s = getComputedStyle(el);
    const seen = !el.closest('script, style, noscript, dialog, [inert], [data-neko], .sr-only')
      && (el.checkVisibility?.({ opacityProperty: true, visibilityProperty: true }) ?? s.visibility === 'visible');
    let l = null;
    if (seen) {
      const font = `${s.fontStyle} ${s.fontWeight} ${s.fontSize} ${s.fontFamily}`;
      g.font = font;
      const m = g.measureText('M');
      l = {
        font, size: parseFloat(s.fontSize), upper: s.textTransform === 'uppercase',
        // rainbow text is transparent over a gradient
        colour: /, 0\)$/.test(s.color) ? accent : s.color,
        up: m.fontBoundingBoxAscent, down: m.fontBoundingBoxDescent,
      };
    }
    looks.set(el, l);
    return l;
  };

  while (walk.nextNode()) {
    const node = walk.currentNode as Text;
    const el = node.parentElement;
    if (!el || !node.data.trim()) continue;
    range.selectNodeContents(node);
    const all = range.getBoundingClientRect();
    if (all.bottom < 0 || all.top > innerHeight || !all.width) continue;
    const l = look(el);
    if (!l) continue;
    let i = 0;
    for (const c of node.data) {
      const from = i;
      i += c.length;
      if (!c.trim()) continue;
      range.setStart(node, from);
      range.setEnd(node, i);
      const r = range.getBoundingClientRect();
      const [mx, my] = [r.x + r.width / 2, r.y + r.height / 2];
      if (!r.width || mx < 0 || my < 0 || mx > innerWidth || my > innerHeight) continue;
      // scrolled out of its box, or under the header
      const top = document.elementFromPoint(mx, my);
      if (!top || !(top.contains(el) || el.contains(top))) continue;
      const y = r.y + (r.height - l.up - l.down) / 2 + l.up;
      letters.push({
        c: l.upper ? c.toUpperCase() : c, font: l.font, colour: l.colour,
        hx: r.x, hy: y, x: r.x, y,
        row: Math.max(14, l.size * 1.2), v: 0.35 + Math.random() * 0.6, part: 0,
        // one or two at first, then everything at once
        at: 6 + Math.floor(LET_GO * Math.random() ** 0.45), state: 'home', rain: false,
      });
    }
  }
  // changing font is the slow part of drawing text
  return letters.sort((a, b) => (a.font < b.font ? -1 : a.font > b.font ? 1 : 0));
}

let falling = false;

export function fall(): void {
  if (falling) return;
  falling = true;
  const root = document.documentElement;
  const css = getComputedStyle(root);
  const accent = css.getPropertyValue('--accent').trim();
  const ink = css.getPropertyValue('--ink').trim();

  // a modal dialog keeps focus and clicks away from the page, and gives focus back
  const box = document.createElement('dialog');
  box.className = 'fall';
  box.setAttribute('aria-label', 'every letter on the page is falling');
  const style = document.createElement('style');
  style.textContent = STYLE;
  const button = document.createElement('button');
  button.type = 'button';
  button.textContent = 'put the letters back';
  const scale = Math.min(2, devicePixelRatio || 1);
  const w = root.clientWidth;
  const h = innerHeight;
  const layer = () => {
    const c = document.createElement('canvas');
    c.setAttribute('aria-hidden', 'true');
    c.width = w * scale;
    c.height = h * scale;
    const g = c.getContext('2d') as CanvasRenderingContext2D;
    g.scale(scale, scale);
    box.append(c);
    return g;
  };
  // the rain keeps its trails, so it needs a sheet of its own
  const rain = layer();
  const page = layer();
  box.append(style, button);

  const letters = collect(page, accent);
  // as many drops as cmatrix would have, once the page is empty
  const enough = Math.min(letters.length, Math.floor(w / 11));
  document.body.append(box);
  box.showModal();
  root.classList.add('falling');

  const draw = (g: CanvasRenderingContext2D, l: Letter, c: string, colour: string, x: number, y: number) => {
    if (font.get(g) !== l.font) { g.font = l.font; font.set(g, l.font); }
    g.fillStyle = colour;
    g.fillText(c, x, y);
  };
  const font = new Map<CanvasRenderingContext2D, string>();

  let n = 0; let last = 0; let raf = 0; let left = 0;

  const tick = () => {
    n += 1;
    // what fell before fades
    rain.globalCompositeOperation = 'destination-out';
    rain.fillStyle = 'rgba(0,0,0,.13)';
    rain.fillRect(0, 0, w, h);
    rain.globalCompositeOperation = 'source-over';
    page.clearRect(0, 0, w, h);
    let drops = 0;
    for (const l of letters) if (l.rain && l.state === 'falling') drops += 1;

    for (const l of letters) {
      if (l.state === 'home') {
        // it lights up just before it goes
        draw(page, l, l.c, l.at - n < 5 ? accent : l.colour, l.x, l.y);
        if (n >= l.at) l.state = 'falling';
      } else if (l.state === 'falling') {
        l.part += l.v;
        if (l.part >= 1) {
          l.part -= 1;
          draw(rain, l, glyph(), accent, l.x, l.y);
          l.y += l.row;
          if (l.y - l.row > h) {
            if (drops < enough) {
              l.rain = true;
              l.y = -Math.random() * h * 0.6;
              l.x = Math.floor(Math.random() * (w / 11)) * 11;
              drops += 1;
            } else l.state = 'gone';
          }
        }
        // the leading one is bright, and still the letter it was
        if (l.state === 'falling') draw(page, l, l.rain ? glyph() : l.c, ink, l.x, l.y);
      }
    }
  };

  const end = () => {
    cancelAnimationFrame(raf);
    removeEventListener('resize', end);
    root.classList.remove('falling');
    box.close();
    box.remove();
    falling = false;
  };

  const back = (t: number) => {
    left ||= t;
    const all = Math.min(1, (t - left) / WAY_BACK);
    rain.canvas.style.opacity = String(Math.max(0, 1 - all * 2.5));
    page.clearRect(0, 0, w, h);
    for (const l of letters) {
      // the ones that let go last are home first
      const wait = (1 - (l.at - 6) / LET_GO) * 0.3;
      const p = 1 - (1 - Math.min(1, Math.max(0, (all - wait) / 0.7))) ** 3;
      draw(page, l, l.c, l.colour, l.x + (l.hx - l.x) * p, l.y + (l.hy - l.y) * p);
    }
    if (all < 1) raf = requestAnimationFrame(back); else end();
  };
  const stop = () => {
    if (left || !falling) return;
    cancelAnimationFrame(raf);
    button.hidden = true;
    // drops are somewhere else by now: those letters come back from above
    for (const l of letters) if (l.rain || l.state === 'gone') { l.x = l.hx; l.y = -30 - Math.random() * h * 0.5; }
    raf = requestAnimationFrame(back);
  };

  const loop = (t: number) => {
    raf = requestAnimationFrame(loop);
    if (t - last < TICK - 4) return;
    last = t;
    tick();
  };

  box.addEventListener('cancel', (e) => { e.preventDefault(); stop(); });
  box.addEventListener('click', stop);
  box.addEventListener('keydown', (e) => {
    // nothing pressed here may scroll the page or reach its shortcuts
    e.stopPropagation();
    if (e.key === 'Escape' || e.key === 'q' || (e.ctrlKey && e.key === 'c')) { e.preventDefault(); stop(); }
    else if (/^(Arrow|Page|Home|End)/.test(e.key)) e.preventDefault();
  });
  box.addEventListener('wheel', (e) => e.preventDefault(), { passive: false });
  // the letters would no longer know where to go back to
  addEventListener('resize', end);
  button.focus();
  tick();
  raf = requestAnimationFrame(loop);
}
