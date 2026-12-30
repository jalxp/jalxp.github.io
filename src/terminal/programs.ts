import type { Program, Tone } from './types';
import { discover } from './eggs';
import { load, save } from './store';
import { banner } from './text';
import { author } from '../config/author';

// programs that take over the window. each draws characters on a grid,
// and Player.tsx looks after the keys, the stop button and reduced motion.

const rand = (n: number) => Math.floor(Math.random() * n);
const from = <T,>(list: readonly T[] | string) => list[rand(list.length)] as T;
const grid = <T,>(cols: number, rows: number, fill: () => T) =>
  Array.from({ length: rows }, () => Array.from({ length: cols }, fill));

function cmatrix(): Program {
  const GLYPHS = 'ｱｲｳｴｵｶｷｸｹｺｻｼｽｾｿﾀﾁﾂﾃﾄﾅﾆﾇﾈﾉﾊﾋﾌﾍﾎﾏﾐﾑﾒﾓﾔﾕﾖﾗﾘﾙﾚﾛﾜﾝ0123456789';
  let drops: { y: number; v: number; n: number }[] = [];
  let cells: string[][] = [];
  return {
    alt: 'green rain: columns of characters falling down the window',
    fps: 18, warmup: 90,
    init(cols, rows) {
      cells = grid(cols, rows, () => from<string>(GLYPHS));
      drops = Array.from({ length: cols }, () => ({ y: -rand(rows * 1.5), v: 0.25 + Math.random() * 0.55, n: 5 + rand(rows) }));
    },
    frame(s) {
      drops.forEach((d, x) => {
        const head = Math.floor(d.y);
        for (let i = 0; i < d.n; i++) {
          const y = head - i;
          if (y < 0 || y >= s.rows) continue;
          if (Math.random() < 0.02) cells[y][x] = from<string>(GLYPHS);
          s.put(x, y, cells[y][x], i ? 'accent' : 'ink', i ? 0.95 - (0.85 * i) / d.n : 1);
        }
        d.y += d.v;
        if (head - d.n > s.rows) Object.assign(d, { y: -rand(s.rows), n: 5 + rand(s.rows) });
      });
    },
  };
}

// the small engine from sl by Toyoda Masashi
function sl(): Program {
  const TOP = [
    '     ++      +------ ',
    '     ||      |+-+ |  ',
    '   /---------|| | |  ',
    '  + ========  +-+ |  ',
  ];
  const WHEELS = [
    [' _|--O========O~\\-+  ', '//// \\_/      \\_/    '],
    [' _|--/O========O\\-+  ', '//// \\_/      \\_/    '],
    [' _|--/~O========O-+  ', '//// \\_/      \\_/    '],
    [' _|--/~\\------/~\\-+  ', '//// \\_O========O    '],
    [' _|--/~\\------/~\\-+  ', '//// \\O========O/    '],
    [' _|--/~\\------/~\\-+  ', '//// O========O_/    '],
  ];
  const COAL = [
    '____                 ',
    '|   \\@@@@@@@@@@@     ',
    '|    \\@@@@@@@@@@@@@_ ',
    '|                  | ',
    '|__________________| ',
    '   (O)       (O)     ',
  ];
  const CAR = [
    '____________________ ',
    '|  ___ ___ ___ ___ | ',
    '|  |_| |_| |_| |_| | ',
    '|__________________| ',
    '|__________________| ',
    '   (O)        (O)    ',
  ];
  const PUFFS = ['(@@@)', '(  )', '(@)', '( )', 'O', 'o', '.'];
  let n = 0;
  let x = 0;
  let smoke: { x: number; age: number }[] = [];
  return {
    alt: 'a steam train crosses the window from right to left',
    fps: 20, warmup: 48,
    init(cols) { n = 0; x = cols; smoke = []; },
    frame(s) {
      const top = Math.max(0, Math.floor((s.rows + 2) / 2) - 2);
      const engine = [...TOP, ...WHEELS[Math.floor(n / 2) % WHEELS.length]];
      for (let r = 0; r < 6; r++) s.put(x, top + r, engine[r] + COAL[r] + CAR[r] + CAR[r], 'ink');
      if (n % 5 === 0) smoke.push({ x: x + 4, age: 0 });
      for (const p of smoke) {
        s.put(p.x + p.age, top - 1 - Math.floor(p.age / 3), PUFFS[Math.min(6, Math.floor(p.age / 3))], 'dim');
        p.age += 1;
      }
      smoke = smoke.filter((p) => p.age < 21);
      n += 1; x -= 1;
      return x < -86;
    },
  };
}

function pipes(): Program {
  // up, right, down, left
  const STEP = [[0, -1], [1, 0], [0, 1], [-1, 0]];
  const BEND: Record<string, string> = {
    '00': '┃', '22': '┃', '11': '━', '33': '━',
    '01': '┏', '32': '┏', '12': '┓', '03': '┓', '10': '┛', '23': '┛', '21': '┗', '30': '┗',
  };
  const TONES: Tone[] = ['accent', 'cyan', 'red', 'dim'];
  let cells: ({ c: string; t: Tone } | null)[][] = [];
  let heads: { x: number; y: number; d: number; t: Tone }[] = [];
  let drawn = 0;
  const start = (cols: number, rows: number) => {
    cells = grid(cols, rows, () => null);
    heads = TONES.map((t) => ({ x: rand(cols), y: rand(rows), d: rand(4), t }));
    drawn = 0;
  };
  return {
    alt: 'coloured pipes grow across the window, turning at random',
    fps: 20, warmup: 120,
    init: start,
    frame(s) {
      if (drawn > s.cols * s.rows * 0.9) start(s.cols, s.rows);
      for (const h of heads) {
        const d = Math.random() < 0.18 ? (h.d + (Math.random() < 0.5 ? 1 : 3)) % 4 : h.d;
        cells[h.y][h.x] = { c: BEND[`${h.d}${d}`], t: h.t };
        h.x = (h.x + STEP[d][0] + s.cols) % s.cols;
        h.y = (h.y + STEP[d][1] + s.rows) % s.rows;
        h.d = d;
        drawn += 1;
      }
      cells.forEach((row, y) => row.forEach((c, x) => c && s.put(x, y, c.c, c.t)));
    },
  };
}

function fire(): Program {
  const CHARS = ' .:-=+*#%@';
  const MAX = 36;
  let heat: number[][] = [];
  return {
    alt: 'a fireplace made of characters, burning along the bottom of the window',
    fps: 12, warmup: 60,
    init(cols, rows) {
      heat = grid(cols, rows + 1, () => 0);
      heat[rows].fill(MAX);
    },
    frame(s) {
      for (let y = 0; y < s.rows; y++) {
        for (let x = 0; x < s.cols; x++) {
          const drift = Math.min(s.cols - 1, Math.max(0, x + rand(3) - 1));
          heat[y][x] = Math.max(0, heat[y + 1][drift] - rand(Math.max(3, Math.round(90 / s.rows))));
          const h = heat[y][x] / MAX;
          if (h > 0.05) s.put(x, y, CHARS[Math.min(9, Math.floor(h * 10))], h > 0.75 ? 'ink' : 'accent', 0.35 + h * 0.65);
        }
      }
    },
  };
}

// after donut.c by Andy Sloane
function donut(): Program {
  let a = 1; let b = 1;
  return {
    alt: 'a donut made of characters, slowly turning',
    fps: 14, warmup: 1,
    init() { a = 1; b = 1; },
    frame(s) {
      const k = Math.min(s.rows / 22, s.cols / 46);
      const depth = new Float32Array(s.cols * s.rows);
      const lit = new Int8Array(s.cols * s.rows).fill(-1);
      const [sa, ca, sb, cb] = [Math.sin(a), Math.cos(a), Math.sin(b), Math.cos(b)];
      for (let j = 0; j < 6.28; j += 0.07) {
        const [sj, cj] = [Math.sin(j), Math.cos(j)];
        for (let i = 0; i < 6.28; i += 0.02) {
          const [si, ci] = [Math.sin(i), Math.cos(i)];
          const h = cj + 2;
          const d = 1 / (si * h * sa + sj * ca + 5);
          const t = si * h * ca - sj * sa;
          const x = Math.floor(s.cols / 2 + 30 * k * d * (ci * h * cb - t * sb));
          const y = Math.floor(s.rows / 2 + 15 * k * d * (ci * h * sb + t * cb));
          if (x < 0 || y < 0 || x >= s.cols || y >= s.rows) continue;
          const at = x + y * s.cols;
          if (d <= depth[at]) continue;
          depth[at] = d;
          lit[at] = Math.max(0, Math.floor(8 * ((sj * sa - si * cj * ca) * cb - si * cj * sa - sj * ca - ci * cj * sb)));
        }
      }
      lit.forEach((n, at) => {
        if (n >= 0) s.put(at % s.cols, Math.floor(at / s.cols), '.,-~:;=!*#$@'[Math.min(11, n)], 'accent', 0.45 + n / 20);
      });
      a += 0.07; b += 0.03;
    },
  };
}

// the rules are John Conway's
function life(): Program {
  let cells: boolean[][] = [];
  let age = 0;
  const seed = (cols: number, rows: number) => { cells = grid(cols, rows, () => Math.random() < 0.28); age = 0; };
  return {
    alt: "conway's game of life: small colonies of cells growing, settling and dying out",
    fps: 5, warmup: 12, hint: 'space starts again',
    init: seed,
    key(k) { if (k === ' ') seed(cells[0].length, cells.length); },
    frame(s) {
      cells.forEach((row, y) => row.forEach((on, x) => on && s.put(x, y, 'o', 'accent')));
      cells = cells.map((row, y) => row.map((on, x) => {
        let n = 0;
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
          if ((dx || dy) && cells[(y + dy + s.rows) % s.rows][(x + dx + s.cols) % s.cols]) n += 1;
        }
        return n === 3 || (on && n === 2);
      }));
      age += 1;
      if (age > 500) seed(s.cols, s.rows);
    },
  };
}

function aquarium(): Program {
  const RIGHT = ['><>', '><))°>', '>->'];
  const LEFT = ['<><', '<°((><', '<-<'];
  const TONES = ['accent', 'cyan', 'red', 'ink'] as const;
  type Fish = { s: string; x: number; y: number; v: number; t: (typeof TONES)[number] };
  let fish: Fish[] = [];
  let bubbles: { x: number; y: number }[] = [];
  let n = 0;
  const make = (cols: number, rows: number, anywhere: boolean): Fish => {
    const right = Math.random() < 0.5;
    const s = from<string>(right ? RIGHT : LEFT);
    return {
      s, y: 1 + rand(Math.max(1, rows - 4)), t: from(TONES), v: (right ? 1 : -1) * (0.15 + Math.random() * 0.4),
      x: anywhere ? rand(cols) : right ? -s.length : cols,
    };
  };
  return {
    alt: 'small text fish swim past each other over a bed of weeds',
    fps: 12, warmup: 1,
    init(cols, rows) { fish = Array.from({ length: Math.max(4, Math.round((cols * rows) / 110)) }, () => make(cols, rows, true)); bubbles = []; n = 0; },
    frame(s) {
      for (let x = 2; x < s.cols; x += 7) {
        for (let h = 0; h < 2 + (x % 3); h++) s.put(x, s.rows - 1 - h, (h + Math.floor(n / 10)) % 2 ? ')' : '(', 'dim');
      }
      fish = fish.map((f) => {
        s.put(Math.round(f.x), f.y, f.s, f.t);
        if (Math.random() < 0.01) bubbles.push({ x: Math.round(f.x), y: f.y });
        f.x += f.v;
        return f.x < -8 || f.x > s.cols + 8 ? make(s.cols, s.rows, false) : f;
      });
      bubbles = bubbles.filter((b) => { s.put(b.x, Math.floor(b.y), b.y % 2 < 1 ? 'o' : '°', 'dim'); b.y -= 0.2; return b.y > 0; });
      n += 1;
    },
  };
}

function snow(): Program {
  let flakes: { x: number; y: number; v: number; c: string }[] = [];
  let n = 0;
  return {
    alt: 'snow falling quietly',
    fps: 10, warmup: 1,
    init(cols, rows) {
      flakes = Array.from({ length: Math.round((cols * rows) / 16) }, () =>
        ({ x: rand(cols), y: Math.random() * rows, v: 0.08 + Math.random() * 0.22, c: from<string>('..·*') }));
    },
    frame(s) {
      for (const f of flakes) {
        s.put(Math.round(f.x + Math.sin((n + f.v * 900) / 14)), Math.floor(f.y), f.c, 'ink', 0.4 + f.v * 2);
        f.y += f.v;
        if (f.y >= s.rows) { f.y = 0; f.x = rand(s.cols); }
      }
      n += 1;
    },
  };
}

function fireworks(): Program {
  type Spark = { x: number; y: number; vx: number; vy: number; age: number; t: Tone };
  let rocket: { x: number; y: number; top: number; t: Tone } | null = null;
  let sparks: Spark[] = [];
  let pause = 0;
  return {
    alt: 'fireworks, one at a time, without the noise',
    fps: 15, warmup: 28,
    init() { rocket = null; sparks = []; pause = 0; },
    frame(s) {
      if (!rocket && pause-- <= 0) rocket = { x: 4 + rand(Math.max(1, s.cols - 8)), y: s.rows, top: 2 + rand(Math.max(1, Math.floor(s.rows / 3))), t: from<Tone>(['accent', 'cyan', 'red']) };
      if (rocket) {
        s.put(rocket.x, Math.floor(rocket.y), '|', 'dim');
        rocket.y -= 0.6;
        if (rocket.y <= rocket.top) {
          const { x, y, t } = rocket;
          for (let i = 0; i < 26; i++) {
            const a = (i / 26) * Math.PI * 2;
            const v = i % 2 ? 0.75 : 0.4;
            sparks.push({ x, y, vx: Math.cos(a) * v * 1.9, vy: Math.sin(a) * v * 0.75, age: 0, t });
          }
          rocket = null; pause = 16;
        }
      }
      sparks = sparks.filter((p) => {
        s.put(Math.round(p.x), Math.round(p.y), p.age < 6 ? '*' : p.age < 14 ? '+' : '.', p.t, 1 - p.age / 26);
        p.x += p.vx; p.y += p.vy; p.vx *= 0.93; p.vy = p.vy * 0.93 + 0.015; p.age += 1;
        return p.age < 24;
      });
    },
  };
}

function starfield(): Program {
  type Star = { x: number; y: number; z: number };
  let stars: Star[] = [];
  const make = (): Star => ({ x: Math.random() * 2 - 1, y: Math.random() * 2 - 1, z: 0.2 + Math.random() * 0.8 });
  return {
    alt: 'stars drift past, like the screensaver everyone had',
    fps: 20, warmup: 1,
    init(cols, rows) { stars = Array.from({ length: Math.round((cols * rows) / 14) }, make); },
    frame(s) {
      stars = stars.map((p) => {
        const x = Math.floor(s.cols / 2 + (p.x / p.z) * s.cols * 0.4);
        const y = Math.floor(s.rows / 2 + (p.y / p.z) * s.rows * 0.4);
        if (x < 0 || y < 0 || x >= s.cols || y >= s.rows || p.z < 0.04) return { ...make(), z: 1 };
        s.put(x, y, p.z < 0.3 ? 'o' : p.z < 0.6 ? '*' : '.', 'ink', 1.1 - p.z);
        return { ...p, z: p.z - 0.008 };
      });
    },
  };
}

function dvd(): Program {
  const BOX = ['┌──────┐', `│ ${author.avatar.mark} │`, '└──────┘'];
  const TONES: Tone[] = ['accent', 'cyan', 'red'];
  // walk towards a corner from a random distance, so the wait always pays off
  let left = 0; let hits = 0; let party = 0;
  const wave = (n: number, size: number) => { const m = Math.abs(n) % (2 * size); return m > size ? 2 * size - m : m; };
  return {
    alt: 'a small logo bounces around the window. everyone is waiting for the corner',
    fps: 9, warmup: 1,
    init() { left = 80 + rand(220); hits = 0; party = 0; },
    frame(s) {
      const w = Math.max(1, s.cols - 8);
      const h = Math.max(1, s.rows - 3);
      const x = wave(left, w); const y = wave(left, h);
      const edgeX = x === 0 || x === w; const edgeY = y === 0 || y === h;
      if (edgeX || edgeY) hits += 1;
      if (edgeX && edgeY && !s.still) { party = 24; discover('corner'); }
      BOX.forEach((row, i) => s.put(x, y + i, row, party ? 'rainbow' : TONES[hits % 3]));
      if (party) { party -= 1; s.put(Math.floor(s.cols / 2) - 7, Math.floor(s.rows / 2), 'the corner! :)', 'ink'); }
      left -= 1;
    },
    bye: () => (hits ? `${hits} bounces.` : undefined),
  };
}

function clock(): Program {
  const time = (seconds: boolean) => new Intl.DateTimeFormat('en-GB', {
    timeZone: author.timezone, hour: '2-digit', minute: '2-digit', ...(seconds ? { second: '2-digit' } : {}),
  }).format(new Date());
  return {
    alt: `it is ${time(false)} in coimbra`,
    fps: 2, calm: true,
    init() {},
    frame(s) {
      const rows = banner(time(s.cols > 50 && !s.still), 200).map((r) => r.replace(/#/g, '█'));
      const w = Math.max(...rows.map((r) => r.length));
      const top = Math.max(0, Math.floor((s.rows - 7) / 2));
      rows.forEach((r, i) => s.put(Math.floor((s.cols - w) / 2), top + i, r, 'accent'));
      s.put(Math.floor((s.cols - 7) / 2), top + 6, 'coimbra', 'dim');
    },
  };
}

function breathe(): Program {
  const STEPS = [['breathe in', 4], ['hold', 4], ['breathe out', 6]] as const;
  const ROUND = 14;
  const ROUNDS = 5;
  let word = '';
  let done = false;
  return {
    alt: 'five slow breaths. in for four seconds, hold for four, out for six',
    fps: 12, calm: true,
    init() { word = ''; done = false; },
    live: () => word,
    frame(s, t) {
      if (t >= ROUND * ROUNDS) { done = true; return true; }
      let at = t % ROUND;
      let i = 0;
      while (at >= STEPS[i][1]) { at -= STEPS[i][1]; i += 1; }
      word = STEPS[i][0];
      const part = at / STEPS[i][1];
      const size = i === 0 ? part : i === 1 ? 1 : 1 - part;
      const mid = Math.floor(s.rows / 2);
      s.put(Math.floor((s.cols - word.length) / 2), mid - 2, word, 'ink');
      if (!s.still) {
        const n = 1 + Math.round(((Math.min(s.cols, 60) - 8) / 2) * size);
        s.put(Math.floor(s.cols / 2) - n, mid, '='.repeat(n * 2), 'accent');
      }
      const count = `${Math.floor(t / ROUND) + 1} of ${ROUNDS}`;
      s.put(Math.floor((s.cols - count.length) / 2), mid + 2, count, 'dim');
    },
    bye: () => (done ? 'five breaths. that was all of it. well done.' : 'any number of breaths is a good number.'),
  };
}

function snake(): Program {
  type P = { x: number; y: number };
  const TURN: Record<string, [number, number]> = {
    ArrowUp: [0, -1], ArrowRight: [1, 0], ArrowDown: [0, 1], ArrowLeft: [-1, 0],
    w: [0, -1], d: [1, 0], s: [0, 1], a: [-1, 0], k: [0, -1], l: [1, 0], j: [0, 1], h: [-1, 0],
  };
  let w = 0; let h = 0;
  let body: P[] = [];
  let food: P = { x: 0, y: 0 };
  let dir: [number, number] = [1, 0];
  let turns: [number, number][] = [];
  let state: 'ready' | 'on' | 'over' = 'ready';
  let best = load().snake ?? 0;
  let score = 0;
  const feed = () => {
    if (body.length >= w * h) return;
    do food = { x: rand(w), y: rand(h) }; while (body.some((p) => p.x === food.x && p.y === food.y));
  };
  const reset = () => {
    const y = Math.floor(h / 2);
    body = [3, 2, 1].map((x) => ({ x, y }));
    dir = [1, 0]; turns = []; score = 0; state = 'ready';
    feed();
  };
  return {
    alt: 'snake. arrow keys turn it, space starts again',
    fps: 8, calm: true, swipe: true, hint: 'arrows, or swipe',
    init(cols, rows) { w = Math.floor(cols / 2); h = rows - 1; reset(); },
    key(k) {
      if (state === 'over') { if (k === ' ' || k === 'Enter') reset(); return; }
      const t = TURN[k];
      if (!t) return;
      state = 'on';
      const now = turns[turns.length - 1] ?? dir;
      // no turning straight back into its own neck
      if (t[0] !== -now[0] || t[1] !== -now[1]) turns.push(t);
    },
    live: () => (state === 'over' ? `game over. score ${score}` : ''),
    frame(s) {
      if (state === 'on') {
        dir = turns.shift() ?? dir;
        const head = { x: (body[0].x + dir[0] + w) % w, y: (body[0].y + dir[1] + h) % h };
        const eats = head.x === food.x && head.y === food.y;
        const rest = eats ? body : body.slice(0, -1);
        if (rest.some((p) => p.x === head.x && p.y === head.y)) {
          state = 'over';
          if (score > best) { best = score; save({ snake: best }); }
        } else {
          body = [head, ...rest];
          if (eats) { score += 1; feed(); }
        }
      }
      const tally = `score ${score}   best ${Math.max(best, score)}`;
      s.put(1, h, tally, 'dim');
      for (let x = tally.length + 2; x < s.cols; x++) s.put(x, h, '-', 'dim', 0.6);
      s.put(food.x * 2, food.y, '()', 'red');
      body.forEach((p, i) => s.put(p.x * 2, p.y, i ? '[]' : '##', 'accent', state === 'over' ? 0.5 : 1));
      const say = state === 'ready' ? 'pick a direction' : state === 'over' ? 'game over. space for another go' : '';
      if (say) s.put(Math.max(0, Math.floor((s.cols - say.length) / 2)), Math.max(0, Math.floor(h / 2) - 2), say, 'ink');
    },
    bye: () => (score ? `score ${score}. best ${Math.max(best, score)}.` : undefined),
  };
}

export const PROGRAMS: Record<string, () => Program> = {
  cmatrix, sl, pipes, fire, donut, life, aquarium, snow, fireworks, starfield, dvd, clock, breathe, snake,
};
