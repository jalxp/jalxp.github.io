// on every page, so it stays small: a hello in the developer console, the cat
// coming along from the last page, and one old cheat code.
// everything bigger is fetched when it is asked for.
import type { Ctx, Result } from '../terminal/types';

const accent = () => getComputedStyle(document.documentElement).getPropertyValue('--accent').trim() || '#ffb454';

// --- something small to read on screen (and out loud) when no terminal is around
let toast: HTMLElement | null = null;
let hide: ReturnType<typeof setTimeout> | undefined;
function tell(text: string) {
  if (!toast) {
    toast = document.createElement('div');
    toast.setAttribute('role', 'status');
    toast.style.cssText = 'position:fixed;left:16px;right:16px;bottom:16px;z-index:200;width:fit-content;max-width:min(520px,calc(100vw - 32px));'
      + 'margin:0 auto;font:15px/1.5 var(--mono-ui);color:var(--ink);background:var(--panel);'
      + 'border:1px solid var(--accent);border-radius:4px;white-space:pre-line;pointer-events:none';
    document.body.append(toast);
  }
  toast.style.padding = '10px 16px';
  toast.style.visibility = 'visible';
  // a status that was only just added is not read out, so the words come a moment later
  setTimeout(() => { if (toast) toast.textContent = text; }, 60);
  clearTimeout(hide);
  hide = setTimeout(() => { if (toast) { toast.textContent = ''; toast.style.visibility = 'hidden'; } }, 7000);
}

async function found(id: string): Promise<string> {
  const eggs = await import('../terminal/eggs');
  eggs.discover(id);
  return eggs.announce().map((l) => l.t).join('\n');
}

// --- the cat follows you from page to page
const cat = () => import('../terminal/neko');
try { if (sessionStorage.getItem('jaPortfolio:neko') === '1') cat().then((c) => c.callNeko()); } catch {}

// --- up, up, down, down
const CODE = 'ArrowUp ArrowUp ArrowDown ArrowDown ArrowLeft ArrowRight ArrowLeft ArrowRight b a'.split(' ');
let at = 0;
document.addEventListener('keydown', async (e) => {
  const t = e.target;
  if (t instanceof HTMLElement && (/^(INPUT|TEXTAREA)$/.test(t.tagName) || t.isContentEditable)) return;
  const key = e.key.length === 1 ? e.key.toLowerCase() : e.key;
  // a third "up" still counts as the second one
  at = key === CODE[at] ? at + 1 : key === CODE[0] ? (at === 2 ? 2 : 1) : 0;
  if (at < CODE.length) return;
  at = 0;
  (await cat()).callNeko();
  tell(['30 lives, and a cat.', await found('konami')].filter(Boolean).join('\n'));
});

// --- the developer console
const css = {
  big: () => `font:700 28px/1.4 ui-monospace,monospace;color:${accent()}`,
  text: 'font:13px/1.6 ui-monospace,monospace',
  dim: 'font:12px/1.6 ui-monospace,monospace;opacity:.7',
};

const context = (history: string[]): Ctx => {
  const window_ = () => document.querySelector('.term .thidden');
  const elsewhere = 'that one needs the terminal window. it is on the home page.';
  const here = (cmd: string): Result => {
    if (!window_()) return elsewhere;
    document.dispatchEvent(new CustomEvent('ja:run', { detail: cmd }));
    return 'look at the terminal on the page.';
  };
  return {
    cols: 80,
    history,
    say: (r) => { import('../terminal/shell').then((s) => print(s.toOut(r).lines)); },
    clear: () => console.clear(),
    go: (href) => { location.href = href; },
    play: (name, args) => here([name, ...args].join(' ')),
    ask: () => elsewhere,
    full: () => here('full'),
  };
};

type Lines = { t: string; tone?: string; cmds?: readonly string[] }[];
function print(lines: Lines) {
  const rainbow = lines.some((l) => l.tone === 'rainbow');
  const text = lines.map((l) => [l.t, l.cmds?.join('   ')].filter(Boolean).join('\n    ')).join('\n');
  // %s, so that nothing in the text is read as formatting
  console.log('%c%s', `${css.text}${rainbow ? ';color:#c38bff' : ''}`, text);
}

const typed: string[] = [];
const ja = {
  help() {
    console.log(
      '%cja.run("help")%c      everything the terminal can do, from here\n'
      + 'ja.run("fortune | cowsay")\n'
      + 'ja.cat()            a cat\n'
      + 'ja.theme("green")   or amber, red, blue, purple, mono, paper, dark\n'
      + 'ja.eggs()           how many you have found',
      css.text, css.text,
    );
  },
  async run(command = 'help') {
    const shell = await import('../terminal/shell');
    const { discover } = await import('../terminal/eggs');
    discover('console');
    const outs = await shell.run(String(command), context(typed));
    typed.push(String(command));
    outs.forEach((o) => print(o.lines));
  },
  cat: () => ja.run('neko'),
  theme: (name = 'random') => ja.run(`theme ${name}`),
  eggs: () => ja.run('eggs'),
};
Object.assign(window, { ja });

console.log('%c{ja}', css.big());
console.log(
  '%colá! you opened the drawer where the cables are. make yourself at home.\n'
  + 'there is a small shell in here too. try %cja.help()%c\n\n'
  + 'made by joão, by hand and with some help. if something looks broken, tell me: hello@joaoaleixo.com',
  css.text, `${css.text};font-weight:700`, css.text,
);
console.log(
  '%cone serious line: if somebody told you to paste something here that you do not understand, on this site or any other, do not.',
  css.dim,
);
