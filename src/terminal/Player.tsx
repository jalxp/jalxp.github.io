import { useEffect, useRef, useState } from 'react';
import type { Program, Result, Screen, Tone } from './types';
import { PROGRAMS } from './programs';
import { reducedMotion } from './store';

interface Props {
  name: string;
  /** run even though the system asks for less motion */
  move: boolean;
  onDone: (bye: Result) => void;
}

const TONES = ['ink', 'accent', 'cyan', 'red', 'dim'] as const;
const VARS = { ink: '--ink', accent: '--accent', cyan: '--cyan', red: '--red', dim: '--ink-muted' };

/** draws a program from programs.ts on a grid of characters */
export default function Player({ name, move, onDone }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const program = useRef<Program>(null);
  program.current ??= PROGRAMS[name]();
  const p = program.current;
  const [moving, setMoving] = useState(() => move || !!p.calm || !reducedMotion());
  const [live, setLive] = useState('');
  const finish = useRef(() => {});
  finish.current = () => onDone(p.bye?.());

  useEffect(() => {
    box.current?.focus({ preventScroll: true });
    // after a long output the page can be scrolled past the top of the window
    box.current?.closest('.term')?.scrollIntoView({ block: 'nearest' });
  }, []);

  useEffect(() => {
    const c = canvas.current as HTMLCanvasElement;
    const g = c.getContext('2d') as CanvasRenderingContext2D;
    const root = document.documentElement;
    let cols = 0; let rows = 0; let cw = 0; let ch = 0;
    let colours: Record<string, string> = {};
    let look = '';
    let raf = 0; let last = 0; let began = 0;

    const paint = () => {
      const now = `${root.dataset.accent} ${root.dataset.theme}`;
      if (now === look) return;
      look = now;
      const css = getComputedStyle(c);
      colours = Object.fromEntries(TONES.map((t) => [t, css.getPropertyValue(VARS[t]).trim()]));
    };

    const screen: Screen = {
      get cols() { return cols; },
      get rows() { return rows; },
      still: !moving || reducedMotion(),
      put(x, y, s, tone = 'ink', alpha = 1) {
        if (y < 0 || y >= rows) return;
        g.globalAlpha = Math.max(0, Math.min(1, alpha));
        if (tone !== 'rainbow') g.fillStyle = colours[tone as Exclude<Tone, 'rainbow'>];
        let at = x;
        for (const ch1 of s) {
          if (ch1 !== ' ' && at >= 0 && at < cols) {
            if (tone === 'rainbow') g.fillStyle = `hsl(${(at * 9 + y * 18) % 360} 75% ${root.dataset.theme === 'light' ? 35 : 68}%)`;
            g.fillText(ch1, (at + 0.5) * cw, (y + 0.5) * ch);
          }
          at += 1;
        }
      },
    };

    const draw = (seconds: number) => {
      paint();
      g.clearRect(0, 0, c.width, c.height);
      return p.frame(screen, seconds);
    };

    const size = () => {
      const r = c.getBoundingClientRect();
      const px = r.width < 480 ? 12 : 14;
      const scale = Math.min(2, devicePixelRatio || 1);
      const font = `${px}px ${getComputedStyle(c).fontFamily}`;
      g.font = font;
      cw = g.measureText('M').width;
      ch = Math.round(px * 1.2);
      const [w, h] = [Math.floor(r.width / cw), Math.floor(r.height / ch)];
      if (w < 1 || h < 1 || (w === cols && h === rows)) return;
      [cols, rows] = [w, h];
      c.width = Math.round(r.width * scale);
      c.height = Math.round(r.height * scale);
      // centre what is left over
      g.setTransform(scale, 0, 0, scale, ((r.width - w * cw) / 2) * scale, ((r.height - h * ch) / 2) * scale);
      g.font = font;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      look = '';
      p.init(cols, rows);
      if (!moving) for (let i = 0; i <= (p.warmup ?? 0); i++) draw(i / p.fps);
    };

    const loop = (t: number) => {
      raf = requestAnimationFrame(loop);
      if (!cols || t - last < 1000 / p.fps - 4) return;
      last = t;
      began ||= t;
      const over = draw((t - began) / 1000);
      if (p.live) setLive(p.live());
      if (over) { cancelAnimationFrame(raf); finish.current(); }
    };

    size();
    const watch = new ResizeObserver(size);
    watch.observe(c);
    if (moving) raf = requestAnimationFrame(loop);
    return () => { watch.disconnect(); cancelAnimationFrame(raf); };
  }, [moving, p]);

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Tab') return;
    // nothing pressed here may reach the site's own shortcuts
    e.stopPropagation();
    const onButton = (e.target as HTMLElement).tagName === 'BUTTON';
    if (e.key === 'Escape' || e.key === 'q' || (e.ctrlKey && e.key === 'c')) {
      e.preventDefault();
      finish.current();
      return;
    }
    if (e.metaKey || e.ctrlKey || e.altKey || onButton) return;
    if (p.key) {
      if (e.key.startsWith('Arrow') || e.key === ' ') e.preventDefault();
      p.key(e.key);
    }
  };

  const from = useRef<{ x: number; y: number } | null>(null);
  const onUp = (e: React.PointerEvent) => {
    if (!from.current) return;
    const dx = e.clientX - from.current.x;
    const dy = e.clientY - from.current.y;
    from.current = null;
    if (Math.hypot(dx, dy) < 16) p.key?.(' ');
    else if (Math.abs(dx) > Math.abs(dy)) p.key?.(dx > 0 ? 'ArrowRight' : 'ArrowLeft');
    else p.key?.(dy > 0 ? 'ArrowDown' : 'ArrowUp');
  };

  return (
    <div ref={box} className="tplay" role="group" aria-label={`${name}. ${p.alt}. press q to stop`} tabIndex={-1} onKeyDown={onKeyDown}>
      <canvas
        ref={canvas}
        role="img"
        aria-label={p.alt}
        style={p.swipe ? { touchAction: 'none' } : undefined}
        onPointerDown={(e) => { from.current = { x: e.clientX, y: e.clientY }; }}
        onPointerUp={onUp}
      />
      <div className="tplay-bar">
        <span>{moving ? p.hint ?? '' : 'one frame, because your system asks for less motion'}</span>
        {!moving && <button type="button" className="tcmd" onClick={() => { setMoving(true); box.current?.focus(); }}>play it</button>}
        <button type="button" className="tcmd" onClick={() => finish.current()}>stop <kbd aria-hidden="true">q</kbd></button>
      </div>
      <p className="sr-only" role="status">{live}</p>
    </div>
  );
}
