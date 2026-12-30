import type { Call, Command, Line, Out, Result } from './types';
import { author } from '../config/author';
import { availability } from '../config/availability';
import { homelab } from '../config/homelab';
import { now } from '../config/now';
import { reading } from '../config/reading';
import { timeline } from '../config/timeline';
import { dayNote } from './days';
import { discover, listEggs } from './eggs';
import { ALIASES, PAGES, cat, find, ls, profile, site, tree } from './files';
import { callNeko, nekoHere, petNeko, sendNekoHome } from './neko';
import { forget, load, reducedMotion, save, today } from './store';
import { COMPLIMENTS, COW_EYES, FORTUNES, SMALL_THINGS, WAYS_DOWN, banner, cow, pick, rot13, wrap } from './text';

const ACCENTS = ['green', 'amber', 'red', 'blue', 'purple', 'mono'] as const;

const dim = (t: string): Line => ({ t, tone: 'dim' });
const red = (t: string): Line => ({ t, tone: 'red' });
const accent = (t: string): Line => ({ t, tone: 'accent' });
const table = (rows: readonly (readonly [string, string])[]): string[] => {
  const w = Math.max(...rows.map(([k]) => k.length));
  return rows.map(([k, v]) => `${k.padEnd(w)}  ${v}`);
};

/** the words after a command, or the lines that came through the pipe */
const input = (c: Call, fallback?: string): string[] => {
  if (c.args.length) return [c.args.join(' ')];
  if (c.stdin) return c.stdin.lines.map((l) => l.t);
  return fallback === undefined ? [] : [fallback];
};
/** filters keep colours, links and drawings, and change only the text or the order */
const through = (c: Call, change: (lines: Line[]) => Line[]): Out => ({
  lines: change(c.stdin ? c.stdin.lines : input(c).map((t) => ({ t }))),
  alt: c.stdin?.alt,
});
const count = (c: Call, fallback: number) => {
  const n = parseInt(c.args.join('').replace(/\D/g, ''), 10);
  return Number.isFinite(n) ? Math.min(n, 200) : fallback;
};

function prefs(change: Record<string, unknown>) {
  try {
    const p = JSON.parse(localStorage.getItem('jaPortfolio:prefs') || '{}');
    localStorage.setItem('jaPortfolio:prefs', JSON.stringify({ ...p, ...change }));
  } catch {}
}
function setAccent(a: string): Line {
  document.documentElement.dataset.accent = a;
  prefs({ accent: a });
  return { t: `accent → ${a}`, tone: 'accent' };
}
function setPaper(theme: 'light' | 'dark'): string {
  document.documentElement.dataset.theme = theme;
  prefs({ theme });
  return theme === 'light' ? 'theme → paper' : 'theme → dark';
}

const inCoimbra = (options: Intl.DateTimeFormatOptions, d = new Date()) =>
  new Intl.DateTimeFormat('en-GB', { timeZone: author.timezone, ...options }).format(d).toLowerCase();

function uptime(): string {
  const since = new Date(author.since);
  const d = new Date();
  const last = new Date(since);
  last.setFullYear(d.getFullYear());
  if (last > d) last.setFullYear(d.getFullYear() - 1);
  return `${last.getFullYear() - since.getFullYear()} years, ${Math.floor((+d - +last) / 86400000)} days`;
}

// what these remember lasts until the page is left
let depth = 0;
let readings = 0;
let armedAt = 0;

const STAGES = ['.', ',', 'i', 'y', 'Y', '*Y', '*Y*', '(@)'];
const pot = (watered: number): Line[] => {
  const s = STAGES[Math.min(watered, STAGES.length - 1)];
  return [accent(`  ${s.padStart(4 + Math.floor(s.length / 2)).padEnd(7)}`), { t: '  \\_____/' }];
};

const greet = (said: 'bom dia' | 'boa tarde' | 'boa noite'): Result => {
  const h = Number(inCoimbra({ hour: '2-digit', hour12: false }));
  const right = h >= 5 && h < 12 ? 'bom dia' : h >= 12 && h < 20 ? 'boa tarde' : 'boa noite';
  if (said !== right) return `quase. em coimbra são ${inCoimbra({ hour: '2-digit', minute: '2-digit' })}: diz-se ${right}.`;
  if (said === 'bom dia') discover('bomdia');
  return `${right}! :)`;
};

/** programs that take over the window. they live in programs.ts, loaded when first used */
const SCREENS: Record<string, string> = {
  cmatrix: 'green rain, in whatever colour you like',
  sl: 'what you get for typing ls too fast',
  pipes: 'plumbing, the relaxing kind',
  fire: 'a fireplace',
  donut: 'a donut, turning',
  life: "conway's game of life",
  aquarium: 'fish',
  snow: 'quiet snow',
  fireworks: 'fireworks without the noise',
  starfield: 'the old screensaver',
  dvd: 'wait for the corner',
  clock: 'a big clock, coimbra time',
  breathe: 'five slow breaths, together',
  snake: 'the game from the phone',
};
const SCREEN_EGGS: Record<string, string> = { sl: 'train', cmatrix: 'rain' };

const GROUPS: readonly (readonly [string, readonly string[]])[] = [
  ['about me', ['whoami', 'now', 'reading', 'projects', 'writing', 'resume', 'contact', 'neofetch']],
  ['toys', ['neko', 'fortune', 'cowsay', 'fortune | cowsay | lolcat', 'banner hello', 'cmatrix', 'redpill', 'pipes', 'fire', 'donut', 'dvd', 'aquarium', 'life', 'starfield', 'clock']],
  ['games', ['snake', 'guess', 'roll', 'coin', '8ball']],
  ['nice things', ['compliment', 'hug', 'breathe', 'today', 'plant', 'tea', 'snow', 'fireworks']],
  ['look around', ['ls', 'tree', 'cat readme.md', 'man joao', 'date', 'netstat', 'history']],
  ['make it yours', ['theme random', 'theme paper', 'theme dark', 'crt', 'full', 'clear']],
];

const C: Record<string, Command> = {
  // --- finding your way
  help: {
    about: 'this list',
    run: () => [
      ...GROUPS.flatMap(([name, cmds]): Line[] => [{ t: name, tone: 'dim', cmds }]),
      { t: 'commands can be joined with |, && and ;. tab completes, up repeats, ctrl+c stops.', tone: 'dim' },
      { t: 'some commands are not on this list. this keeps score:', tone: 'dim', cmds: ['eggs'] },
    ],
  },
  man: {
    about: 'the manual', usage: 'man <command>',
    run: ({ args: [name] }) => {
      if (!name) return 'what manual page do you want?';
      const key = name.toLowerCase();
      if (['joao', 'joão'].includes(key)) {
        return [
          accent('JOAO(1)'), 'NAME', '    joao - ios engineer by day, chronic tinkerer by night',
          'SYNOPSIS', '    joao [--homelab] [--gamedev] [--retro] [problem ...]',
          'DESCRIPTION', ...table(profile()).map((r) => `    ${r}`),
          'AVAILABILITY', ...table(availability.map((a) => [a.key, a.value])).map((r) => `    ${r}`),
          'SEE ALSO', { t: '    about(7)', tone: 'cyan', href: '/about/' },
        ];
      }
      const cmd = COMMANDS.get(key);
      if (!cmd) return Object.hasOwn(ALIASES, key) ? `${key} is short for: ${ALIASES[key]}` : 'RTFM.';
      return [accent(`${key.toUpperCase()}(1)`), 'NAME', `    ${key} - ${cmd.about}`, 'SYNOPSIS', `    ${cmd.usage ?? key}`];
    },
  },
  eggs: {
    about: 'how many easter eggs you have found', usage: 'eggs [--reset]',
    run: ({ args }) => {
      if (args[0] !== '--reset') return listEggs();
      save({ eggs: [] });
      return 'all hidden again. happy hunting.';
    },
  },
  ls: { about: 'list what is here', usage: 'ls [-a] [folder]', run: ({ args }) => ls(args) },
  tree: { about: 'list everything at once', run: () => tree() },
  cat: {
    about: 'read a file', usage: 'cat <file>',
    run: (c) => {
      if (c.args.length) return cat(c.args);
      if (c.stdin) return c.stdin;
      discover('meow');
      return 'meow.';
    },
  },
  cd: {
    about: 'go to a page', usage: 'cd <page>',
    run: async ({ args, cx }) => {
      if (!args[0]) return "usage: cd <name>. try 'ls' to see what's available";
      const href = await find(args.join(' '));
      if (!href) return red(`cd: ${args[0]}: no such directory`);
      cx.go(href);
      return 'connecting...';
    },
  },
  open: {
    about: 'open a page, post, project or profile', usage: 'open <name>',
    run: async ({ args, cx }) => {
      if (!args[0]) return { t: 'usage: open <name>. for instance:', cmds: ['open drawdown-391', 'open github', 'open contact'] };
      const href = await find(args.join(' '));
      if (!href) return red(`open: ${args[0]}: nothing by that name`);
      cx.go(href);
      return 'connecting...';
    },
  },
  pwd: { about: 'where you are', run: () => '/home/joao' },
  history: { about: 'what you typed', run: ({ cx }) => cx.history.map((h, i) => `${String(i + 1).padStart(3)}  ${h}`) },
  clear: { about: 'wipe the window', run: ({ cx }) => cx.clear() },
  full: { about: 'make the window fill the screen, or stop doing so', run: ({ cx }) => cx.full() },
  exit: {
    about: 'leave', hidden: true, egg: 'leave',
    run: () => ({ t: 'the tab is yours, you can go whenever you like. or say hi first:', cmds: ['contact'] }),
  },
  which: {
    about: 'where a command lives', hidden: true,
    run: ({ args: [n] }) => (!n ? [] : COMMANDS.has(n) ? `/usr/games/${n}` : Object.hasOwn(ALIASES, n) ? `${n}: aliased to ${ALIASES[n]}` : `${n} not found`),
  },
  alias: { about: 'the short names', hidden: true, run: () => cat(['.zshrc']) },

  // --- about joão
  whoami: { about: 'who is this', run: () => ['joão aleixo — ios engineer / tinkerer', dim('and you are a very welcome guest.')] },
  now: { about: 'what i am up to', run: () => table(now.map((r) => [r.key, r.value])) },
  reading: { about: 'what is on the shelf', run: () => reading.map((b) => `[${b.status}] ${b.title}, ${b.author}`) },
  projects: {
    about: 'things i make',
    run: async () => [
      ...(await site()).projects.filter((p) => p.status !== 'archived').map((p): Line => ({ t: `${p.name}: ${p.tagline} (${p.status})`, tone: 'cyan', href: `/projects/${p.id}/` })),
      { t: 'all of them →', href: '/projects/' },
    ],
  },
  writing: {
    about: 'things i wrote down',
    run: async () => (await site()).posts.map((p) => ({ t: `${p.date}  ${p.title}`, tone: 'cyan', href: `/writing/${p.id}/` })),
  },
  resume: {
    about: 'the structured view',
    run: () => [{ t: 'on this site →', tone: 'cyan', href: '/resume/' }, { t: 'as a pdf →', tone: 'cyan', href: '/joao-aleixo-resume.pdf' }],
  },
  contact: {
    about: 'say hi',
    run: () => [
      { t: 'the form →', tone: 'cyan', href: '/contact/' },
      ...author.socials.map((s): Line => ({ t: `${s.name.toLowerCase()}: ${s.handle}`, tone: 'cyan', href: s.url })),
    ],
  },
  uses: { about: 'hardware, editors, services', run: () => cat(['uses.md']) },
  finger: {
    about: 'ask what someone is up to', usage: 'finger joao', hidden: true,
    run: ({ args: [who] }) => {
      if (who && !/^jo[aã]o|^jalxp/i.test(who)) return `finger: ${who}: no such user. there is only joao here.`;
      discover('finger');
      return [
        `Login: joao              Name: ${author.name}`, 'Directory: /home/joao   Shell: /bin/zsh',
        'Plan:', ...now.map((r) => `  ${r.key}: ${r.value}`),
      ];
    },
  },
  neofetch: {
    about: 'the obligatory one',
    run: ({ cx }) => {
      const root = document.documentElement.dataset;
      const facts = table([
        ['os', 'JA-OS v2.0'], ['host', location.hostname], ['uptime', uptime()], ['shell', 'zsh, more or less'],
        ['theme', `${root.theme === 'light' ? 'paper' : 'dark'}, ${root.accent}`],
        ...profile().filter(([k]) => ['location', 'editor', 'keyboard', 'daily driver'].includes(k)),
        ['eggs', `${(load().eggs ?? []).length} found`],
      ]);
      const logo = banner('{JA}', 40);
      const alt = facts.join('. ').replace(/ +/g, ' ');
      if (cx.cols < 64) return { alt, lines: [...logo.map(accent), { t: '' }, ...facts.map((t) => ({ t }))] };
      const pad = Math.max(...logo.map((l) => l.length)) + 4;
      const top = Math.max(0, Math.floor((facts.length - logo.length) / 2));
      return { alt, lines: facts.map((f, i) => ({ t: `${(logo[i - top] ?? '').padEnd(pad)}${f}` })) };
    },
  },
  date: {
    about: 'the time where i am', usage: 'date [--academic]',
    run: ({ args }) => {
      if (args[0] === '--academic') {
        discover('quarter');
        return `${inCoimbra({ hour: '2-digit', minute: '2-digit' }, new Date(Date.now() - 15 * 60000))}, academic time. in coimbra, classes start a quarter of an hour late.`;
      }
      return [
        inCoimbra({ weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZoneName: 'short' }) + ', coimbra',
        dim('students may prefer: date --academic'),
      ];
    },
  },
  cal: {
    about: 'this month', hidden: true,
    run: () => {
      const d = new Date();
      const lead = (new Date(d.getFullYear(), d.getMonth(), 1).getDay() + 6) % 7;
      const days = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
      const cells = [...Array(lead).fill('   '), ...Array.from({ length: days }, (_, i) => (i + 1 === d.getDate() ? `[${i + 1}`.padStart(3) : String(i + 1).padStart(3)))];
      const rows: string[] = [];
      for (let i = 0; i < cells.length; i += 7) rows.push(cells.slice(i, i + 7).join('').replace(/\[(\d+)( |$)/, '[$1]$2'));
      return {
        alt: `calendar. today is the ${d.getDate()}`,
        lines: [accent(d.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' }).toLowerCase()), dim(' mo tu we th fr sa su'), ...rows.map((t) => ({ t }))],
      };
    },
  },
  uptime: { about: 'time since the first day of the job', run: () => `up ${uptime()}. no planned maintenance.` },
  uname: { about: 'what this runs on', hidden: true, run: () => 'JA-OS v2.0 joaoaleixo.com zsh (more or less)' },
  hostname: { about: 'the name of this machine', hidden: true, run: () => 'homelab' },
  id: { about: 'who you are here', hidden: true, run: () => 'uid=1000(guest) gid=1000(welcome) groups=curious,kind' },
  motd: { about: 'the message of the day', run: () => dayNote() ?? pick(FORTUNES) },
  netstat: {
    about: 'who did this page call?',
    run: () => {
      const seen = new Map<string, number>([[location.host, 1]]);
      for (const e of performance.getEntriesByType('resource')) {
        const h = new URL(e.name, location.href).host;
        seen.set(h, (seen.get(h) ?? 0) + 1);
      }
      return [
        ...table([...seen].map(([h, n]) => [h, `${n} request${n === 1 ? '' : 's'}`])),
        dim(seen.size === 1 ? 'nobody else. sorry to disappoint.' : 'read from your own browser, just now.'),
      ];
    },
  },

  // --- how it looks
  theme: {
    about: 'change the colours', usage: `theme <${ACCENTS.join('|')}|random|paper|dark>`,
    run: ({ args: [a = ''] }) => {
      const t = a.toLowerCase();
      if (!t) return { t: 'pick one:', cmds: [...ACCENTS, 'random', 'paper', 'dark'].map((x) => `theme ${x}`) };
      if (t === 'random') return setAccent(pick(ACCENTS.filter((x) => x !== document.documentElement.dataset.accent)));
      if (t === 'paper' || t === 'light') return setPaper('light');
      if (t === 'dark') return setPaper('dark');
      if (!(ACCENTS as readonly string[]).includes(t)) return [`theme: '${t}': not a known accent`, `try one of: ${ACCENTS.join(', ')}`];
      return setAccent(t);
    },
  },
  crt: {
    about: 'scanlines on or off',
    run: () => {
      const on = document.body.classList.toggle('scanlines');
      prefs({ scanlines: on });
      return `scanlines ${on ? 'on' : 'off'}`;
    },
  },

  // --- text toys
  echo: { about: 'say it back', hidden: true, run: ({ args }) => args.join(' ') },
  fortune: { about: 'a thought', run: () => pick(FORTUNES) },
  cowsay: {
    about: 'a cow says it', usage: 'cowsay [-bdgpstwy] <text>',
    run: (c) => {
      const eyes = c.args.find((a) => Object.hasOwn(COW_EYES, a));
      const rest = { ...c, args: c.args.filter((a) => a !== eyes) };
      const rows = input(rest, 'moo.').flatMap((l) => (c.stdin?.alt ? [l] : wrap(l, Math.min(40, c.cx.cols - 4))));
      return { alt: `a cow says: ${rows.join(' ')}`, lines: cow(rows, eyes && COW_EYES[eyes]).map((t) => ({ t })) };
    },
  },
  cowthink: {
    about: 'a cow thinks it', hidden: true,
    run: (c) => {
      const rows = input(c, 'moo?').flatMap((l) => wrap(l, Math.min(40, c.cx.cols - 4)));
      return { alt: `a cow thinks: ${rows.join(' ')}`, lines: cow(rows, 'oo', true).map((t) => ({ t })) };
    },
  },
  lolcat: {
    about: 'the same, in a rainbow', usage: 'lolcat <text>, or: something | lolcat',
    run: (c) => (c.args.length || c.stdin
      ? through(c, (l) => l.map((x) => ({ ...x, tone: 'rainbow' as const })))
      : { t: 'it needs something to colour in:', cmds: ['neofetch | lolcat', 'fortune | cowsay | lolcat'] }),
  },
  banner: {
    about: 'big letters', usage: 'banner <text>',
    run: (c) => {
      const text = input(c, 'hello').join(' ').slice(0, 40);
      return { alt: `in big letters: ${text}`, lines: banner(text, c.cx.cols).map((t) => ({ t, tone: 'accent' as const })) };
    },
  },
  rev: { about: 'backwards', hidden: true, run: (c) => through(c, (l) => l.map((x) => ({ ...x, t: [...x.t].reverse().join('') }))) },
  rot13: { about: 'the world’s weakest secret', hidden: true, run: (c) => through(c, (l) => l.map((x) => ({ ...x, t: rot13(x.t) }))) },
  tac: { about: 'cat, from the bottom', hidden: true, run: (c) => through(c, (l) => [...l].reverse()) },
  sort: { about: 'in order', hidden: true, run: (c) => through(c, (l) => [...l].sort((a, b) => a.t.localeCompare(b.t))) },
  shuf: { about: 'in no order', hidden: true, run: (c) => through(c, (l) => l.map((x) => [Math.random(), x] as const).sort((a, b) => a[0] - b[0]).map(([, x]) => x)) },
  uniq: { about: 'without repeats', hidden: true, run: (c) => through(c, (l) => l.filter((x, i) => x.t !== l[i - 1]?.t)) },
  nl: { about: 'with line numbers', hidden: true, run: (c) => through(c, (l) => l.map((x, i) => ({ ...x, t: `${String(i + 1).padStart(3)}  ${x.t}` }))) },
  head: { about: 'the first lines', usage: 'something | head -n 5', hidden: true, run: (c) => (c.stdin ? through(c, (l) => l.slice(0, count(c, 10))) : 'head: needs something piped in') },
  tail: { about: 'the last lines', usage: 'something | tail -n 5', hidden: true, run: (c) => (c.stdin ? through(c, (l) => l.slice(-count(c, 10))) : 'tail: needs something piped in') },
  grep: {
    about: 'only the lines with this in them', usage: 'something | grep <text>', hidden: true,
    run: (c) => {
      const word = c.args.filter((a) => !a.startsWith('-')).join(' ').toLowerCase();
      if (!c.stdin || !word) return 'usage: something | grep <text>';
      return through(c, (l) => l.filter((x) => x.t.toLowerCase().includes(word)));
    },
  },
  wc: {
    about: 'count lines, words and letters', hidden: true,
    run: (c) => {
      const l = input(c);
      return `${l.length} lines, ${l.join(' ').split(/\s+/).filter(Boolean).length} words, ${l.join('').length} letters`;
    },
  },
  seq: { about: 'count', usage: 'seq <n>', hidden: true, run: (c) => Array.from({ length: count(c, 10) }, (_, i) => String(i + 1)) },
  yes: { about: 'agree', hidden: true, run: ({ args }) => [...Array<string>(12).fill(args.join(' ') || 'y'), dim('...you get the idea.')] },

  redpill: {
    about: 'every letter on the page comes loose', usage: 'redpill [--move]',
    run: async ({ args }) => {
      if (reducedMotion() && !args.includes('--move')) {
        return { t: 'this one moves a lot, and your system asks for less of that. if you want it anyway:', cmds: ['redpill --move'] };
      }
      const { fall } = await import('./fall');
      // leave a moment to read this before it falls too
      setTimeout(fall, 900);
      return 'hold on to something. esc, or a tap, puts every letter back.';
    },
  },
  bluepill: {
    about: 'the other one', hidden: true, egg: 'bluepill',
    run: () => 'nothing happens. it was a website all along. a nice one, though.',
  },

  // --- the cat
  neko: {
    about: 'a cat for your pointer', usage: 'neko [home]',
    run: ({ args: [a] }) => {
      if (['home', 'off', 'stop', '--stop'].includes(a)) {
        if (!nekoHere()) return 'there is no cat here at the moment.';
        sendNekoHome();
        return 'the cat has gone home. it had a nice time.';
      }
      if (nekoHere()) return { t: 'the cat is already here.', cmds: ['pet', 'neko home'] };
      callNeko();
      return { t: 'a cat has found your pointer. it will follow you to the other pages too.', cmds: ['pet', 'neko home'] };
    },
  },
  pet: {
    about: 'pet the cat', hidden: true,
    run: () => {
      if (!petNeko()) return { t: 'there is no cat here yet.', cmds: ['neko'] };
      discover('purr');
      return 'prrrrrr.';
    },
  },

  // --- games
  guess: {
    about: 'guess a number from 1 to 100',
    run: ({ cx }) => {
      const n = 1 + Math.floor(Math.random() * 100);
      let tries = 0;
      return cx.ask('?', (text) => {
        if (/^(q|quit|exit)$/i.test(text.trim())) return { out: `it was ${n}.`, done: true };
        const g = parseInt(text, 10);
        if (!Number.isFinite(g)) return { out: 'a number from 1 to 100, or q to stop.' };
        tries += 1;
        if (g === n) return { out: `yes, ${n}. ${tries === 1 ? 'first try. suspicious.' : `${tries} tries.`}`, done: true };
        return { out: g < n ? 'higher.' : 'lower.' };
      }) ?? 'i have a number from 1 to 100. what is it?';
    },
  },
  roll: {
    about: 'roll dice', usage: 'roll [2d6]',
    run: ({ args: [a = '1d6'] }) => {
      const m = /^(\d{0,2})d(\d{1,4})$/i.exec(a);
      if (!m || !Number(m[2])) return 'usage: roll 2d6';
      const rolls = Array.from({ length: Math.max(1, Number(m[1] || 1)) }, () => 1 + Math.floor(Math.random() * Number(m[2])));
      return rolls.length === 1 ? String(rolls[0]) : `${rolls.join(' + ')} = ${rolls.reduce((x, y) => x + y, 0)}`;
    },
  },
  coin: { about: 'heads or tails', run: () => (Math.random() < 0.004 ? 'it landed on its edge.' : pick(['heads.', 'tails.'])) },
  '8ball': {
    about: 'ask it anything', usage: '8ball <question>',
    run: () => pick(['yes.', 'no.', 'ask the logs.', 'yes, but not on a friday.', 'it depends. it always depends.', 'try turning it off and on again.', 'the cat says yes.', 'you already know.']),
  },

  // --- nice things
  compliment: { about: 'you deserve one', run: () => pick(COMPLIMENTS) },
  hug: { about: 'free of charge', run: () => ({ alt: 'a hug', lines: [accent('(>^_^)>  <(^_^<)')] }) },
  today: { about: 'one small good thing to do', run: () => pick(SMALL_THINGS) },
  tea: {
    about: 'a timer that says when the tea is ready', usage: 'tea [minutes]',
    run: ({ args: [a = '3'], cx }) => {
      const min = Number(a);
      if (!(min > 0 && min <= 60)) return 'usage: tea 3 (up to 60 minutes)';
      setTimeout(() => cx.say(accent('your tea is ready. careful, hot.')), min * 60000);
      return `kettle on. ${min} minute${min === 1 ? '' : 's'}, if you keep this page open.`;
    },
  },
  plant: {
    about: 'something small to look after',
    run: () => {
      const p = load().plant ?? { since: today(), watered: 0, last: '' };
      save({ plant: p });
      return [
        ...pot(p.watered),
        p.watered >= 7 ? 'in bloom. you did that.' : p.watered ? `watered on ${p.watered} day${p.watered === 1 ? '' : 's'}.` : 'a seed. it is yours now.',
        { t: 'it does not die if you forget it. it waits.', tone: 'dim', cmds: ['water'] },
      ];
    },
  },
  water: {
    about: 'water the plant', hidden: true,
    run: () => {
      const p = load().plant ?? { since: today(), watered: 0, last: '' };
      if (p.last === today()) return 'it has had enough for today. have some yourself.';
      const next = { ...p, watered: p.watered + 1, last: today() };
      save({ plant: next });
      if (next.watered >= 7) discover('bloom');
      return [...pot(next.watered), next.watered >= 7 ? 'it is in bloom!' : 'good. come back tomorrow.'];
    },
  },
  thanks: { about: 'you are welcome', hidden: true, egg: 'thanks', run: () => 'thank you, for being here. de nada.' },
  goodnight: { about: 'sleep well', hidden: true, run: () => 'boa noite. the server stays up so that you do not have to.' },
  tired: { about: 'it happens', hidden: true, run: () => 'then stop for today. it will all still be here tomorrow, and that is allowed.' },
  sorry: { about: 'no need', hidden: true, run: () => 'it is fine. really.' },
  hello: { about: 'hi', hidden: true, run: () => ({ t: 'olá! make yourself at home.', cmds: ['help'] }) },
  bom: { about: 'bom dia', hidden: true, run: ({ args }) => (args[0] === 'dia' ? greet('bom dia') : 'bom... quê?') },
  boa: { about: 'boa tarde, boa noite', hidden: true, run: ({ args }) => (args[0] === 'tarde' ? greet('boa tarde') : args[0] === 'noite' ? greet('boa noite') : 'boa!') },
  saudade: {
    about: 'n.', hidden: true, egg: 'saudade',
    run: () => ['saudade: no translation found.', 'closest match: missing something, and being glad that it was there to miss.'],
  },

  // --- things people type into terminals
  sudo: {
    about: 'please', usage: 'sudo <anything>', hidden: true,
    run: ({ args }) => {
      if (/^make me a sandwich/i.test(args.join(' '))) { discover('sandwich'); return 'okay.'; }
      discover('sudo');
      return 'guest is not in the sudoers file. this incident has been reported to the cat.';
    },
  },
  make: {
    about: 'make something', hidden: true,
    run: ({ args }) => {
      const what = args.join(' ');
      if (/^(coffee|caf[eé]|tea)$/i.test(what)) return C.coffee.run({ args: [], stdin: null } as unknown as Call);
      if (/^me a sandwich/i.test(what)) return 'what? make it yourself.';
      return what ? `make: *** no rule to make target '${what}'. stop.` : 'make: *** no targets. have a rest.';
    },
  },
  coffee: {
    about: 'hot', hidden: true, egg: 'teapot',
    run: () => ["418: i'm a teapot.", { t: 'what i can do is watch the clock for you:', cmds: ['tea 3'] }],
  },
  rm: {
    about: 'remove', hidden: true,
    run: ({ args }) => {
      if (!args.length) return 'rm: remove what?';
      if (!args.some((a) => /^-\w*r/i.test(a) || a === '/' || a === '*')) return red(`rm: ${args[0]}: read-only file system`);
      discover('wipe');
      return [red('removing /bin'), red('removing /home/joao/unfinished-side-projects'), red('removing /var/log/regrets'), 'only joking. nothing here can be deleted. it is all still there.'];
    },
  },
  vim: {
    about: 'the editor', hidden: true,
    run: ({ cx }) => {
      let tries = 0;
      return cx.ask(':', (text) => {
        if (/^:?(q!?|wq!?|x|qa!?)$/i.test(text.trim()) || text === 'ZZ') {
          discover('vim');
          return { out: tries ? 'free again. it happens to everyone.' : 'out on the first try. respect.', done: true };
        }
        tries += 1;
        return { out: tries < 3 ? red(`E492: not an editor command: ${text}`) : 'type q and press enter. you can do this.' };
      }) ?? ['~', '~', 'you are in vim now.'];
    },
  },
  nano: { about: 'the other editor', hidden: true, run: () => '^X to exit. there, that was easy.' },
  emacs: { about: 'the other other editor', hidden: true, run: () => 'a fine operating system. it only needs a good editor.' },
  git: {
    about: 'version control', usage: 'git log', hidden: true,
    run: ({ args: [sub, ...rest] }) => {
      switch (sub) {
        case 'log': return timeline.flatMap((t, i): Line[] => [accent(`commit ${(0xc01b7a ^ (Number(t.year) * 7919 + i)).toString(16).padStart(7, '0')}  ${t.year}`), { t: `    ${t.text}` }]);
        case 'status': return ['on branch main', 'nothing to commit. go outside.'];
        case 'blame': return 'it was me.';
        case 'push': return rest.some((a) => /^(-f|--force)/.test(a)) ? red('no.') : 'everything up-to-date.';
        case 'pull': return 'already up to date.';
        case 'commit': return "aborting commit: message 'wip' was used too many times.";
        default: return { t: 'usage: git <log|status|blame|push>', cmds: ['git log'] };
      }
    },
  },
  docker: {
    about: 'containers', usage: 'docker ps', hidden: true,
    run: () => homelab.map((h) => `${h.status.padEnd(4)} ${h.name.padEnd(11)} ${h.role}`),
  },
  npm: { about: 'packages', hidden: true, run: () => 'added 1,402 packages. you needed one of them.' },
  brew: { about: 'packages', hidden: true, run: () => 'updating homebrew... (this is all it ever says)' },
  apt: {
    about: 'packages', hidden: true,
    run: ({ args: [a] }) => {
      if (a !== 'moo') return 'this apt has super cow powers. and nothing else.';
      discover('moo');
      return { alt: 'a cow asks: have you mooed today?', lines: ['         (__)', '         (oo)', '   /------\\/', '  / |    ||', ' *  /\\---/\\', '    ~~   ~~', '...have you mooed today?...'].map((t) => ({ t })) };
    },
  },
  swift: {
    about: 'the language', hidden: true, egg: 'unwrap',
    run: () => [red('fatal error: unexpectedly found nil while unwrapping an Optional value'), { t: 'i wrote about nil once →', tone: 'cyan', href: '/writing/nil-vs-null-in-ios/' }],
  },
  xcode: { about: 'indexing', hidden: true, run: () => ['indexing...', 'indexing...', 'your build will start once the fan has reached cruising altitude.'] },
  nil: { about: 'nothing', hidden: true, egg: 'nothing', run: () => dim('(no output. that is correct.)') },
  null: { about: 'nothing', hidden: true, egg: 'nothing', run: () => '(null)' },
  nsnull: { about: 'nothing', hidden: true, egg: 'nothing', run: () => '<null>' },
  ping: {
    about: 'is anybody there', usage: 'ping <host>', hidden: true,
    run: ({ args: [h = 'joao'] }) => [...[1, 2, 3].map((n) => `64 bytes from ${h}: seq=${n} time=${8 + Math.floor(Math.random() * 30)} ms`), '0% packet loss. somebody is home.'],
  },
  ssh: { about: 'come in', hidden: true, run: () => red('permission denied (publickey). the homelab likes its privacy.') },
  curl: {
    about: 'fetch', hidden: true,
    run: ({ args }) => {
      const file = /(humans|robots|llms)\.txt$/.exec(args[args.length - 1] ?? '');
      return file ? cat([file[0]]) : 'this page only talks to itself. see for yourself: netstat';
    },
  },
  iwlist: {
    about: 'networks in range', usage: 'iwlist scan', hidden: true, egg: 'survey',
    run: async () => {
      const { posts } = await site();
      const bars = (n: number) => '#'.repeat(n).padEnd(5, '.');
      const row = (name: string, n: number, href: string): Line => ({ t: `${bars(n)}  -${90 - n * 9} dBm  ${name}`, tone: 'cyan', href });
      return [
        ...Object.entries(PAGES).map(([name, href], i) => row(name, Math.max(2, 5 - Math.floor(i / 2)), href)),
        ...posts.map((p) => row(p.id, 1, `/writing/${p.id}/`)),
        dim(`${bars(1)}  -88 dBm  why-is-my-tv-phoning-home`),
      ];
    },
  },
  gauge: {
    about: 'read the gauge', hidden: true,
    run: () => {
      readings += 1;
      if (readings === 1) return '391.0. you write it in the log.';
      if (readings === 2) return '391.0. same as before. good.';
      if (readings === 3) { discover('gauge'); return '390.6. you check the log. the log says 390.6 all the way up.'; }
      return [`${(391 - Math.random() * 0.9).toFixed(1)}.`, { t: 'about the game →', tone: 'cyan', href: '/projects/drawdown-391/' }];
    },
  },
  descend: {
    about: 'go down one level', hidden: true,
    run: () => {
      const level = WAYS_DOWN[depth];
      depth += 1;
      if (depth < WAYS_DOWN.length) return { t: level, cmds: ['descend', 'ascend'] };
      depth = 0;
      discover('descend');
      return level;
    },
  },
  ascend: { about: 'go back up', hidden: true, run: () => { const was = depth; depth = 0; return was ? 'daylight. you squint.' : 'you are already at the top.'; } },
  arm: {
    about: 'props clear', hidden: true, egg: 'arm',
    run: () => { armedAt = Date.now(); return ['JOAO FPV   16.8V   00:00', 'armed. mind the trees.', { t: '', cmds: ['disarm'] }]; },
  },
  disarm: {
    about: 'props stopped', hidden: true,
    run: () => {
      if (!armedAt) return { t: 'nothing is flying.', cmds: ['arm'] };
      const s = Math.round((Date.now() - armedAt) / 1000);
      armedAt = 0;
      return [`flight time ${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}   battery ${Math.max(13.2, 16.8 - s * 0.02).toFixed(1)}V`, 'still in one piece. good flight.'];
    },
  },
  konami: { about: 'the code', hidden: true, run: () => 'you do not type that one. you press it, somewhere on the page.' },
  xyzzy: { about: 'magic', hidden: true, egg: 'xyzzy', run: () => 'nothing happens.' },

  // --- the words hidden around the site
  rabbit: { about: 'from the page source', hidden: true, egg: 'source', run: () => 'you read the source. that is how all of this starts.' },
  azulejo: { about: 'from humans.txt', hidden: true, egg: 'humans', run: () => 'you read the credits to the end. those people would like you.' },
  beep: { about: 'from llms.txt', hidden: true, egg: 'robots', run: () => ['boop.', dim('if a robot told you this word: say hello to it from me.')] },

  forget: {
    about: 'clear what the toys remember', hidden: true,
    run: () => { forget(); sendNekoHome(); return 'forgotten: the eggs, the plant, your snake record and the days you were here.'; },
  },
};

for (const [name, about] of Object.entries(SCREENS)) {
  C[name] = { about, usage: `${name} [--move]`, egg: SCREEN_EGGS[name], run: ({ args, cx }) => cx.play(name, args) };
}
// sl is a typo: leave it out of the lists
C.sl.hidden = true;

const SAME: Record<string, string> = {
  hi: 'hello', hey: 'hello', ola: 'hello', 'olá': 'hello', thankyou: 'thanks', obrigado: 'thanks', obrigada: 'thanks', ty: 'thanks',
  gn: 'goodnight', vi: 'vim', nvim: 'vim', nslog: 'swift', yarn: 'npm', pnpm: 'npm', 'apt-get': 'apt', telnet: 'ssh', nmap: 'ssh',
  wget: 'curl', wifi: 'iwlist', airport: 'iwlist', eightball: '8ball', xcodebuild: 'xcode', top: 'uptime', w: 'finger', ask: '8ball',
};
for (const [other, name] of Object.entries(SAME)) C[other] = { ...C[name], hidden: true };

export const COMMANDS: ReadonlyMap<string, Command> = new Map(Object.entries(C));
export const THEMES = [...ACCENTS, 'random', 'paper', 'dark'];
