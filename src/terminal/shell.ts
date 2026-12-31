import type { Ctx, Out, Result } from './types';
import { COMMANDS, THEMES } from './commands';
import { announce, discover } from './eggs';
import { ALIASES, PAGES, fileNames, find, known, site, toLines } from './files';
import { load, save, today } from './store';
import { distance } from './text';
import { rabbitHoles } from '../config/rabbit-holes';

export { announce };
/** fetch the list of posts and projects early, so Tab can complete them */
export const warm = () => { site().catch(() => {}); };

const ENV: Record<string, string> = {
  USER: 'guest', HOME: '/home/joao', SHELL: '/bin/zsh', EDITOR: 'vim', TERM: 'xterm-amber', PWD: '/home/joao',
};
const OPS = ['&&', '||', '|', ';', '>'];

interface Token { v: string; op: boolean }

const opAt = (s: string, i: number) =>
  // a wink is not the end of a command
  (s.startsWith(';)', i) || s.startsWith(';-)', i) ? undefined : OPS.find((o) => s.startsWith(o, i)));
const expand = (s: string) => s.replace(/\$(\w+)/g, (all, name) => ENV[name] ?? all);

export function lex(src: string): Token[] {
  const out: Token[] = [];
  let i = 0;
  while (i < src.length) {
    if (/\s/.test(src[i])) { i += 1; continue; }
    const op = opAt(src, i);
    if (op) { out.push({ v: op, op: true }); i += op.length; continue; }
    let v = '';
    while (i < src.length && !/\s/.test(src[i]) && !opAt(src, i)) {
      const c = src[i];
      // an apostrophe inside a word (don't) is only an apostrophe
      const end = c === '"' || (c === "'" && !v) ? src.indexOf(c, i + 1) : -1;
      if (end > i) {
        const inner = src.slice(i + 1, end);
        v += c === '"' ? expand(inner) : inner;
        i = end + 1;
      } else if (c === '\\' && i + 1 < src.length) {
        v += src[i + 1];
        i += 2;
      } else {
        let word = '';
        while (i < src.length && !/[\s"\\]/.test(src[i]) && !opAt(src, i)) { word += src[i]; i += 1; }
        v += expand(word || src[i++]);
      }
    }
    out.push({ v, op: false });
  }
  return out;
}

export const toOut = (r: Result): Out =>
  (r && typeof r === 'object' && 'lines' in r ? r : { lines: toLines(r) });

function closest(name: string): string | undefined {
  let best: string | undefined;
  // one slip in a short word, two in a long one
  let least = name.length > 4 ? 3 : 2;
  for (const [n, c] of COMMANDS) {
    if (c.hidden) continue;
    const d = distance(name, n);
    if (d < least) { least = d; best = n; }
  }
  return best;
}

async function runOne(words: string[], stdin: Out | null, cx: Ctx): Promise<{ out: Out; ok: boolean }> {
  const short = words[0]?.toLowerCase();
  const argv = Object.hasOwn(ALIASES, short) ? [...ALIASES[short].split(' '), ...words.slice(1)] : words;
  const name = argv[0].toLowerCase();
  const cmd = COMMANDS.get(name);
  if (!cmd) {
    // like zsh, a folder on its own means: go there
    const plain = name.replace(/\/+$/, '');
    if (argv.length === 1 && (name.includes('/') || name === '~' || Object.hasOwn(PAGES, plain) || plain === 'home')) {
      const href = await find(name);
      if (href) { cx.go(href); return { out: toOut('connecting...'), ok: true }; }
    }
    const guess = closest(name);
    return {
      ok: false,
      out: toOut([{ t: `${argv[0]}: command not found.${guess ? ' did you mean:' : ''}`, tone: 'red' }, { t: '', cmds: guess ? [guess, 'help'] : ['help'] }]),
    };
  }
  const out = toOut(await cmd.run({ args: argv.slice(1), stdin, cx }));
  if (cmd.egg) discover(cmd.egg);
  return { out, ok: !out.lines.some((l) => l.tone === 'red') };
}

const split = (tokens: Token[], ops: string[]) => {
  const parts: { before: string; tokens: Token[] }[] = [{ before: '', tokens: [] }];
  for (const t of tokens) {
    if (t.op && ops.includes(t.v)) parts.push({ before: t.v, tokens: [] });
    else parts[parts.length - 1].tokens.push(t);
  }
  return parts;
};

function noteVisit(): void {
  const t = load();
  const day = today();
  if (t.last === day) return;
  if (t.last) discover('guest');
  save({ first: t.first ?? day, last: day });
}

/** run a whole line. never throws: what goes wrong is printed */
export async function run(src: string, cx: Ctx): Promise<Out[]> {
  noteVisit();
  const outs: Out[] = [];
  const last = [...cx.history].reverse().find((h) => !h.includes('!!')) ?? '';
  const tokens = lex(src.replace(/(^|\s)!!(?=\s|$)/g, (_, space) => space + last));
  let ok = true;
  for (const part of split(tokens, [';', '&&', '||'])) {
    if (!part.tokens.length) continue;
    if ((part.before === '&&' && !ok) || (part.before === '||' && ok)) continue;
    const redirect = part.tokens.findIndex((t) => t.op && t.v === '>');
    if (redirect >= 0) {
      outs.push(toOut({ t: `zsh: read-only file system: ${part.tokens[redirect + 1]?.v ?? '?'}`, tone: 'red' }));
      ok = false;
      continue;
    }
    const stages = split(part.tokens, ['|']).map((s) => s.tokens.map((t) => t.v)).filter((s) => s.length);
    let flow: Out | null = null;
    try {
      for (const words of stages) {
        const r: { out: Out; ok: boolean } = await runOne(words, flow, cx);
        flow = r.out;
        ok = r.ok;
        if (!ok) break;
      }
      if (ok && stages.length > 2) discover('plumber');
    } catch {
      flow = toOut({ t: 'something went wrong with that one. it is not your fault.', tone: 'red' });
      ok = false;
    }
    if (flow?.lines.length) outs.push(flow);
  }
  const eggs = announce();
  if (eggs.length) outs.push({ lines: eggs });
  return outs;
}

/** finish the last word, or say what it could become. null: nothing to add */
export function complete(src: string): { text: string; options: string[] } | null {
  const m = /(^|[|;&]\s*)?(\S*)$/.exec(src);
  const word = m?.[2] ?? '';
  const before = src.slice(0, src.length - word.length);
  const segment = before.split(/[|;]|&&/).pop() ?? '';
  const cmd = segment.trim().split(/\s+/)[0];
  if (!word && !cmd) return null;

  let options: string[];
  if (!cmd) {
    options = [...COMMANDS].filter(([, c]) => !c.hidden).map(([n]) => n);
  } else if (cmd === 'theme') options = THEMES;
  else if (cmd === 'man') options = ['joao', ...[...COMMANDS].filter(([, c]) => !c.hidden).map(([n]) => n)];
  else if (['cat', 'ls', 'cd', 'open'].includes(cmd)) {
    const i = known();
    options = [
      ...(cmd === 'cat' || cmd === 'ls' ? fileNames(word.startsWith('.')) : []),
      ...(cmd === 'cat' ? [] : Object.keys(PAGES)),
      ...(cmd === 'cat' ? [] : rabbitHoles.map((h) => `rabbit-holes/${h.key}`)),
      ...(cmd === 'ls' || !i ? [] : [...i.projects.map((p) => `projects/${p.id}`), ...i.posts.map((p) => `writing/${p.id}`)]),
    ];
  } else return null;

  const hits = options.filter((o) => o.startsWith(word.toLowerCase()));
  if (!hits.length) return null;
  if (hits.length === 1) return hits[0] === word ? null : { text: before + hits[0], options: [] };
  let common = hits[0];
  for (const h of hits) while (!h.startsWith(common)) common = common.slice(0, -1);
  return { text: before + (common.length > word.length ? common : word), options: hits };
}
