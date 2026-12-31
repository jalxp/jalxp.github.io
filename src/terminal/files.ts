import type { Line, Out, Result } from './types';
import { discover } from './eggs';
import { author } from '../config/author';
import { now } from '../config/now';
import { pinned } from '../config/pinned';
import { rabbitHoles } from '../config/rabbit-holes';
import { reading } from '../config/reading';
import { uses } from '../config/uses';

// the pretend home directory. pages are folders, and the files hold real things.

export interface Index {
  posts: { id: string; title: string; description: string; date: string }[];
  projects: { id: string; name: string; tagline: string; year: string; status: string }[];
}

let index: Promise<Index> | undefined;
let loaded: Index | null = null;
/** posts and projects, from /terminal.json, fetched once and only when asked for */
export const site = (): Promise<Index> =>
  (index ??= fetch('/terminal.json')
    .then(async (r) => {
      if (!r.ok) throw new Error(String(r.status));
      loaded = (await r.json()) as Index;
      return loaded;
    })
    .catch((e) => { index = undefined; throw e; }));
/** the same, if it is already here: tab completion can't wait */
export const known = () => loaded;

export const PAGES: Record<string, string> = {
  about: '/about/', projects: '/projects/', writing: '/writing/', resume: '/resume/',
  contact: '/contact/', uses: '/uses/', links: '/links/', privacy: '/privacy/',
};

export const ALIASES: Record<string, string> = {
  ll: 'ls -a', la: 'ls -a', '..': 'cd ~', please: 'sudo', cls: 'clear', quit: 'exit', logout: 'exit',
  figlet: 'banner', matrix: 'cmatrix', train: 'sl', cat5: 'neko', cv: 'resume', hire: 'contact', aafire: 'fire',
  collapse: 'redpill', fall: 'redpill', detach: 'redpill', yolo: 'git push --force',
};

const web = (path: string) => async (): Promise<Result> => {
  const r = await fetch(path);
  if (!r.ok) return `cat: ${path.slice(1)}: ${r.status}`;
  return (await r.text()).trimEnd().split('\n');
};

const FILES: Record<string, () => Result | Promise<Result>> = {
  'readme.md': () => [
    "hi, i'm joão. ios engineer by day, chronic tinkerer by night.",
    'this terminal is a toy, but everything it says about me is true.',
    { t: 'type help, or press one of these:', cmds: ['help', 'now', 'projects', 'neko', 'eggs'] },
  ],
  'intro.txt': () => [
    'ios engineer by day. chronic tinkerer by night.',
    'six years shipping mobile apps. many more breaking things for fun.',
  ],
  'now.txt': () => now.map((r) => `${r.key.padEnd(10)} ${r.value}`),
  'reading.log': () => reading.map((b) => `[${b.status}] ${b.title}, ${b.author}`),
  'uses.md': () => uses.flatMap((g): Line[] => [
    { t: `// ${g.title}`, tone: 'accent' },
    ...g.items.map((i): Line => ({ t: `  ${i.name}${'note' in i && i.note ? ` (${i.note})` : ''}` })),
  ]),
  'humans.txt': web('/humans.txt'),
  'robots.txt': web('/robots.txt'),
  'llms.txt': web('/llms.txt'),
  '.plan': () => now.map((r) => `${r.key}: ${r.value}`),
  '.zshrc': () => [
    '# the ones that work here',
    ...Object.entries(ALIASES).filter(([k]) => k !== 'cat5').map(([k, v]) => `alias ${k}='${v}'`),
    'export EDITOR=vim   # and i still forget how to leave',
  ],
  '.zsh_history': () => [
    'sl', 'ls', 'fortune | cowsay | lolcat', 'make coffee', 'finger joao', 'iwlist scan',
    'sudo make me a sandwich', 'man joao', 'neko', 'pet', 'git push --force', 'exit',
  ],
  '.secret': () => {
    discover('secret');
    return ['you found it. there is no secret.', 'i just like that you looked.'];
  },
};

export const fileNames = (all = false) => Object.keys(FILES).filter((f) => all || !f.startsWith('.'));

const clean = (p: string) => p.toLowerCase().replace(/^(~|\.)?\//, '').replace(/^~$/, '').replace(/\/+$/, '');

export async function ls(args: string[]): Promise<Result> {
  const all = args.some((a) => /^-\w*a/.test(a));
  const path = clean(args.find((a) => !a.startsWith('-')) ?? '');
  if (path === '' || path === '.') {
    return [
      { t: Object.keys(PAGES).map((p) => `${p}/`).join('   '), tone: 'cyan' },
      { t: 'rabbit-holes/', tone: 'cyan' },
      fileNames(all).join('   '),
    ];
  }
  if (path === 'rabbit-holes') return rabbitHoles.map((h) => ({ t: `${h.key}/`, tone: 'cyan', href: `/about/#${h.key}` }));
  if (path === 'projects') return (await site()).projects.map((p) => ({ t: `${p.id}/`, tone: 'cyan', href: `/projects/${p.id}/` }));
  if (path === 'writing') return (await site()).posts.map((p) => ({ t: `${p.id}/`, tone: 'cyan', href: `/writing/${p.id}/` }));
  if (Object.hasOwn(PAGES, path)) return { t: 'index.html', tone: 'cyan', href: PAGES[path] };
  if (Object.hasOwn(FILES, path)) return path;
  return { t: `ls: ${args.find((a) => !a.startsWith('-'))}: no such file or directory`, tone: 'red' };
}

export async function cat(args: string[]): Promise<Result> {
  const lines: Line[] = [];
  for (const arg of args) {
    const path = clean(arg);
    if (Object.hasOwn(FILES, path)) {
      lines.push(...toLines(await FILES[path]()));
      continue;
    }
    if (path === '' || path === 'rabbit-holes' || Object.hasOwn(PAGES, path)) {
      lines.push({ t: `cat: ${arg}: is a directory. try: cd ${path || '~'}`, tone: 'red' });
      continue;
    }
    const [dir, id] = path.split('/');
    const { posts, projects } = await site();
    const post = posts.find((p) => p.id === (id ?? dir) && (!id || dir === 'writing'));
    const project = projects.find((p) => p.id === (id ?? dir) && (!id || dir === 'projects'));
    const hole = rabbitHoles.find((h) => h.key === (id ?? dir));
    if (post) lines.push({ t: post.title, tone: 'accent' }, { t: post.description }, { t: 'read it →', tone: 'cyan', href: `/writing/${post.id}/` });
    else if (project) lines.push({ t: `${project.name} (${project.status})`, tone: 'accent' }, { t: project.tagline }, { t: 'more →', tone: 'cyan', href: `/projects/${project.id}/` });
    else if (hole) lines.push({ t: hole.desc });
    else lines.push({ t: `cat: ${arg}: no such file or directory`, tone: 'red' });
  }
  return lines;
}

export async function tree(): Promise<Out> {
  const { posts, projects } = await site();
  const kids: Record<string, string[]> = {
    projects: projects.map((p) => p.id), writing: posts.map((p) => p.id),
  };
  const names = [...Object.keys(PAGES), 'rabbit-holes', ...fileNames()];
  kids['rabbit-holes'] = rabbitHoles.map((h) => h.key);
  const lines: Line[] = [{ t: '~', tone: 'cyan' }];
  names.forEach((name, i) => {
    const last = i === names.length - 1;
    const dir = !(name in FILES);
    lines.push({ t: `${last ? '`--' : '|--'} ${name}${dir ? '/' : ''}`, tone: dir ? 'cyan' : undefined });
    kids[name]?.forEach((k, j) => lines.push({ t: `|   ${j === kids[name].length - 1 ? '`--' : '|--'} ${k}` }));
  });
  return { lines };
}

/** where a name leads: a page, a post, a project, a rabbit hole or a profile */
export async function find(name: string): Promise<string | null> {
  const path = clean(name).replace('résumé', 'resume');
  if (path === '' || path === 'home') return '/';
  if (Object.hasOwn(PAGES, path)) return PAGES[path];
  if (path === 'rabbit-holes') return '/about/#rabbit-holes';
  const last = path.split('/').pop() as string;
  const hole = rabbitHoles.find((h) => h.key === last);
  if (hole) return `/about/#${hole.key}`;
  const social = author.socials.find((s) => s.name.toLowerCase().replace(/\s+/g, '') === last.replace(/[-\s]+/g, ''));
  if (social) return social.url;
  if (['humans.txt', 'robots.txt', 'llms.txt'].includes(path)) return `/${path}`;
  const { posts, projects } = await site();
  if (projects.some((p) => p.id === last)) return `/projects/${last}/`;
  if (posts.some((p) => p.id === last)) return `/writing/${last}/`;
  return null;
}

export const profile = () => pinned.map((r) => [r.key, r.value] as const);

export function toLines(r: Result): Line[] {
  if (r == null) return [];
  if (typeof r === 'string') return [{ t: r }];
  if ('lines' in r) return r.lines;
  if (Array.isArray(r)) return r.map((l: Line | string) => (typeof l === 'string' ? { t: l } : l));
  return [r as Line];
}
