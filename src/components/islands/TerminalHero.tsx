import { Suspense, lazy, useCallback, useEffect, useRef, useState } from 'react';
import type { Ctx, Line as TermLine, Out, Result } from '../../terminal/types';
import type { Opening } from '../../terminal/opening';

type Line = { k: string; v: string; o?: 'accent' | 'cyan' | 'red' | 'dim' };

const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
/** with a finger, focusing the prompt would open the keyboard over the output */
const hasMouse = () => window.matchMedia('(pointer: fine)').matches;

// the shell and the toys are only fetched once somebody uses the terminal
const loadShell = () => import('../../terminal/shell');
type Shell = Awaited<ReturnType<typeof loadShell>>;
const Player = lazy(() => import('../../terminal/Player'));

interface Props {
  lines: Line[];
  sessionLabel?: string;
}

type Block = { id: number } & ({ echo: string; prompt: string } | { out: Out });
type Question = { prompt: string; answer: (text: string) => { out?: Result; done?: boolean } };

const MAX_BLOCKS = 120;

/** always one press away, under the prompt */
const KEYS = ['redpill', 'neko', 'snake', 'cmatrix', 'help'];
/** offered in the empty prompt, one after the other: Enter runs it */
const NEXT = ['neko', 'redpill', 'snake', 'compliment', 'cmatrix', 'help'];
/** behind "again, something else" */
const ELSE = [
  'donut', 'banner olá | lolcat', 'aquarium', 'fortune | cowsay | lolcat', 'fire', 'compliment | cowsay -s | lolcat',
  'fireworks', 'today | cowthink | lolcat', 'dvd', 'neofetch | lolcat', 'starfield', 'pipes',
];

function OutputLine({ line, row, run }: { line: TermLine; row: number; run: (cmd: string) => void }) {
  const style = line.tone === 'rainbow' ? ({ '--row': row } as React.CSSProperties) : undefined;
  return (
    <div className={`tline on ${line.tone ?? ''}`} style={style}>
      <span className="tk" />
      <span className="tv">
        {line.href
          ? <a href={line.href} rel={/^https?:/.test(line.href) ? 'noopener' : undefined}>{line.t}</a>
          : line.t && <span className="tt">{line.t}</span>}
        {line.cmds && (
          <span className="tcmds">
            {line.cmds.map((c) => <button key={c} type="button" className="tcmd" onClick={() => run(c)}>{c}</button>)}
          </span>
        )}
        {!line.t && !line.cmds && '\u00A0'}
      </span>
    </div>
  );
}

function Output({ out, run }: { out: Out; run: (cmd: string) => void }) {
  const lines = out.lines.map((l, i) => <OutputLine key={i} line={l} row={i} run={run} />);
  if (!out.alt) return <>{lines}</>;
  return (
    <>
      <p className="sr-only">{out.alt}</p>
      <div className="tart" aria-hidden="true">{lines}</div>
    </>
  );
}

/** a row of the intro. `typed` is how much of it is there while it is being typed */
function IntroLine({ line, state, typed = 0 }: { line: Line; state: 'on' | 'off' | 'typing'; typed?: number }) {
  return (
    <div className={`tline ${state === 'typing' ? 'on typing' : state} ${line.o ?? ''}`}>
      <span className="tk">{line.k}</span>
      <span className="tv">
        {state === 'typing' ? line.v.slice(0, typed) : line.v || '\u00A0'}
        {state === 'typing' && <span className="caret writing" aria-hidden="true" />}
      </span>
    </div>
  );
}

export default function TerminalHero({ lines, sessionLabel = 'SESSION 001' }: Props) {
  const [shown, setShown] = useState(0);
  const [typed, setTyped] = useState(0); // chars typed on the current prompt line
  const [opening, setOpening] = useState<Opening | null>(null); // what it runs by itself, once the intro is there
  const [opened, setOpened] = useState(false);
  const [ready, setReady] = useState(false); // the visitor's turn
  const [focused, setFocused] = useState(false);
  const [input, setInput] = useState('');
  const [blocks, setBlocks] = useState<Block[]>([]);
  const [wiped, setWiped] = useState(false); // `clear` also takes the intro away
  const [history, setHistory] = useState<string[]>([]);
  const [histIdx, setHistIdx] = useState(-1); // -1 = live buffer
  const [program, setProgram] = useState<{ name: string; move: boolean } | null>(null);
  const [question, setQuestion] = useState<Question | null>(null);
  const [full, setFull] = useState(false);
  const [small, setSmall] = useState(false);
  const [off, setOff] = useState(false);

  const termRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const bodyRef = useRef<HTMLDivElement>(null);
  const shell = useRef<Shell | null>(null);
  const queue = useRef<Promise<unknown>>(Promise.resolve());
  const nextId = useRef(0);
  const lastTab = useRef<string | null>(null);
  const historyRef = useRef(history);
  historyRef.current = history;

  const skipIntro = useRef(() => {});
  const lastElse = useRef('');

  // type the intro, run one toy, and hand over
  useEffect(() => {
    let tid: ReturnType<typeof setTimeout> | undefined;
    let over = false;
    // a beat that was cleared never comes, and the intro stops there
    const beat = (ms: number) => new Promise<void>((next) => { tid = setTimeout(next, ms); });
    const type = async (text: string) => {
      for (let c = 1; c <= text.length; c++) {
        setTyped(c);
        await beat(14 + Math.random() * 20);
      }
      await beat(140); // and Enter
      setTyped(0);
    };
    const handOver = () => {
      over = true;
      clearTimeout(tid);
      setShown(lines.length);
      setOpened(true);
      setReady(true);
    };
    skipIntro.current = () => { if (!over) handOver(); };

    // without it the intro only ends sooner
    const fetched = import('../../terminal/opening').then((m) => m.opening, () => null);

    (async () => {
      if (reducedMotion()) setShown(lines.length);
      else {
        await beat(200);
        for (const [i, l] of lines.entries()) {
          if (l.k === '$') await type(l.v);
          else await beat(60);
          setShown(i + 1);
        }
      }
      const make = await Promise.race([fetched, beat(2500)]);
      if (over) return;
      if (make) {
        const first = make(columns());
        setOpening(first);
        if (!reducedMotion()) await type(first.cmd);
      }
      handOver();
    })();

    return () => { over = true; clearTimeout(tid); };
  }, [lines]);

  const add = useCallback((...news: ({ echo: string; prompt: string } | { out: Out })[]) => {
    if (news.length) setBlocks((b) => [...b, ...news.map((n) => ({ ...n, id: nextId.current++ }))].slice(-MAX_BLOCKS));
  }, []);

  // show the start of what was just printed, or its end when it all fits
  useEffect(() => {
    const body = bodyRef.current;
    if (!body || program || !blocks.length) return;
    const echoes = body.querySelectorAll<HTMLElement>('[data-echo]');
    const start = echoes[echoes.length - 1];
    if (body.scrollHeight > body.clientHeight + 1) {
      body.scrollTop = start ? start.offsetTop - 12 : body.scrollHeight;
      return;
    }
    // on a phone the window grows instead of scrolling, so the page moves
    const end = body.lastElementChild;
    end?.scrollIntoView({ block: 'nearest' });
    if (start && start.getBoundingClientRect().top < 60) start.scrollIntoView({ block: 'start' });
  }, [blocks, program]);

  // while the window fills the screen, the page behind it can't be reached
  useEffect(() => {
    if (!full) return;
    const behind: HTMLElement[] = [];
    for (let n = termRef.current as HTMLElement | null; n && n !== document.body; n = n.parentElement) {
      for (const s of n.parentElement?.children ?? []) {
        if (s !== n && s instanceof HTMLElement && !s.inert && !('neko' in s.dataset)) { s.inert = true; behind.push(s); }
      }
    }
    document.body.style.overflow = 'hidden';
    return () => {
      behind.forEach((s) => { s.inert = false; });
      document.body.style.overflow = '';
    };
  }, [full]);

  const toPrompt = () => {
    if (hasMouse()) inputRef.current?.focus({ preventScroll: true });
    else termRef.current?.focus({ preventScroll: true });
  };

  // once a program has stopped, or the window is back on, and the prompt is there again
  const returning = useRef(false);
  useEffect(() => {
    if (program || off || !returning.current) return;
    returning.current = false;
    toPrompt();
  }, [program, off]);

  /** how many letters fit on a line */
  const columns = () => {
    const row = bodyRef.current?.querySelector<HTMLElement>('.tline .tv');
    const ruler = document.createElement('span');
    ruler.textContent = '0'.repeat(20);
    ruler.style.cssText = 'position:absolute;visibility:hidden';
    bodyRef.current?.append(ruler);
    const ch = ruler.getBoundingClientRect().width / 20 || 9;
    ruler.remove();
    return Math.max(24, Math.floor((row?.clientWidth || 320) / ch));
  };

  const context = (): Ctx => {
    return {
      cols: columns(),
      history: historyRef.current,
      say: (r) => { if (shell.current) add({ out: shell.current.toOut(r) }); },
      clear: () => { setBlocks([]); setWiped(true); },
      go: (href) => { setTimeout(() => { window.location.href = href; }, 220); },
      play: (name, args) => { setProgram({ name, move: args.includes('--move') }); },
      ask: (prompt, answer) => { setQuestion({ prompt, answer }); },
      full: () => {
        setFull((f) => !f);
        return full ? 'back to normal.' : 'full size. esc brings the page back.';
      },
    };
  };

  /** run a command as if it had been typed. one at a time, in order */
  const run = (cmd: string, asked = question) => {
    const line = cmd.trim();
    skipIntro.current();
    setInput('');
    setHistIdx(-1);
    setSmall(false);
    add({ echo: line, prompt: asked?.prompt ?? '$' });
    if (!line) return;

    if (asked) {
      const r = asked.answer(line);
      if (r.done) setQuestion(null);
      const eggs = shell.current?.announce() ?? [];
      if (shell.current) add({ out: shell.current.toOut(r.out) }, ...(eggs.length ? [{ out: { lines: eggs } }] : []));
      return;
    }

    setHistory((h) => [...h, line]);
    queue.current = queue.current.then(async () => {
      try {
        shell.current ??= await loadShell();
        const outs = await shell.current.run(line, context());
        add(...outs.map((out) => ({ out })));
      } catch {
        // the script could not be fetched
        add({ out: { lines: [{ t: 'the shell did not load. are you offline?', tone: 'red' }] } });
      }
    });
  };
  const runRef = useRef(run);
  runRef.current = run;

  const press = (cmd: string) => {
    run(cmd);
    if (hasMouse()) inputRef.current?.focus({ preventScroll: true });
  };

  /** the row under the prompt: a new command, even halfway through a question */
  const start = (cmd: string) => {
    setQuestion(null);
    run(cmd, null);
    if (hasMouse()) inputRef.current?.focus({ preventScroll: true });
  };
  const startElse = () => {
    const isNew = ELSE.filter((c) => c !== opening?.cmd && !history.includes(c));
    const from = isNew.length ? isNew : ELSE.filter((c) => c !== lastElse.current);
    lastElse.current = from[Math.floor(Math.random() * from.length)];
    start(lastElse.current);
  };

  const next = ready && !input && !question && !program && !off && !small
    ? NEXT.find((c) => !history.includes(c)) : undefined;
  // only once it has been there for a moment without an Enter, so that pressing it
  // twice does not start something nobody has read yet
  const offeredAt = useRef(0);
  useEffect(() => { offeredAt.current = performance.now(); }, [next]);
  const takeNext = () => {
    const now = performance.now();
    const read = now - offeredAt.current > 400;
    if (!read) offeredAt.current = now; // hammering Enter never gets there
    return next && read ? next : '';
  };
  const takeRef = useRef(takeNext);
  takeRef.current = takeNext;

  // Enter takes the suggestion before anybody has clicked in the window, as long as
  // the prompt is in view and nothing else on the page has the focus
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Enter' || e.repeat || e.defaultPrevented) return;
      if (e.metaKey || e.ctrlKey || e.altKey || e.shiftKey) return;
      if (document.documentElement.dataset.shortcuts === 'off') return;
      const at = document.activeElement;
      if (at && at !== document.body && at !== termRef.current) return;
      const box = inputRef.current?.getBoundingClientRect();
      if (!box || box.top < 0 || box.bottom > window.innerHeight) return;
      if (document.querySelector('dialog[open]')) return; // the help, or the falling letters
      const cmd = takeRef.current();
      if (!cmd) return;
      e.preventDefault();
      runRef.current(cmd);
      inputRef.current?.focus({ preventScroll: true });
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);

  // the developer console can start things in this window
  useEffect(() => {
    const onRun = (e: Event) => {
      setOff(false);
      termRef.current?.scrollIntoView({ block: 'center' });
      runRef.current((e as CustomEvent<string>).detail);
    };
    document.addEventListener('ja:run', onRun);
    return () => document.removeEventListener('ja:run', onRun);
  }, []);

  const stopped = (bye: Result) => {
    returning.current = true;
    setProgram(null);
    const s = shell.current;
    if (s) {
      const news = [s.toOut(bye), { lines: s.announce() }].filter((o) => o.lines.length);
      add(...news.map((out) => ({ out })));
    }
  };

  const focus = (e: React.MouseEvent) => {
    if (!ready || focused || program || off) return;
    if ((e.target as Element).closest('a, button')) return;
    if (window.getSelection()?.toString()) return;
    inputRef.current?.focus({ preventScroll: true });
  };

  const recall = (step: -1 | 1) => {
    if (!history.length || (histIdx === -1 && step === 1)) return;
    const at = histIdx === -1 ? history.length - 1 : Math.max(0, histIdx + step);
    setHistIdx(at >= history.length ? -1 : at);
    setInput(history[at] ?? '');
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    const tabbed = lastTab.current;
    lastTab.current = null;
    if (e.key === 'Enter') {
      e.preventDefault();
      // holding the key down must not start one toy after the other
      if (!(e.repeat && !input)) run(input || takeNext());
    } else if (e.key === 'ArrowRight' && next) {
      e.preventDefault();
      setInput(next);
    } else if (e.key === 'Escape' && !full) {
      e.preventDefault();
      inputRef.current?.blur();
    } else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
      e.preventDefault();
      if (!question) recall(e.key === 'ArrowUp' ? -1 : 1);
    } else if (e.ctrlKey && e.key === 'c' && !window.getSelection()?.toString()) {
      e.preventDefault();
      add({ echo: `${input}^C`, prompt: question?.prompt ?? '$' });
      setInput('');
      setQuestion(null);
    } else if (e.ctrlKey && e.key === 'l' && /Mac/.test(navigator.platform)) {
      e.preventDefault();
      setBlocks([]);
      setWiped(true);
    } else if (e.key === 'Tab' && !e.shiftKey && input && !question && tabbed !== input) {
      // only takes the key when there is something to complete, so Tab still leaves
      const done = shell.current?.complete(input);
      if (!done) return;
      e.preventDefault();
      setInput(done.text);
      lastTab.current = done.text;
      if (done.options.length) add({ out: { lines: [{ t: done.options.join('   '), tone: 'dim' }] } });
    }
  };

  const onTermKey = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape' && full) { e.stopPropagation(); setFull(false); }
  };

  const redButton = () => {
    setFull(false);
    setProgram(null);
    setQuestion(null);
    setOff(true);
    // found, but told when the shell is next used
    import('../../terminal/eggs').then((m) => m.discover('red'));
  };

  const badge = program ? 'RUNNING' : focused ? 'CONNECTED' : sessionLabel;

  return (
    <div
      ref={termRef}
      className={`term ${focused || program ? 'focused' : ''} ${ready ? 'ready' : ''} ${full ? 'full' : ''} ${small ? 'small' : ''}`}
      tabIndex={-1}
      onClick={focus}
      onKeyDown={onTermKey}
    >
      <div className="term-head">
        <div className="tdots">
          <button type="button" className="r" aria-label="Turn the terminal off" disabled={off} onClick={redButton} />
          <button type="button" className="y" aria-label="Minimise the terminal" aria-pressed={small} onClick={() => { setFull(false); setSmall((v) => !v); }} />
          <button type="button" className="g" aria-label="Fill the screen with the terminal" aria-pressed={full} onClick={() => { setSmall(false); setFull((v) => !v); }} />
        </div>
        <div className="tname">joao@homelab — {program?.name ?? '-zsh'} — 80×24</div>
        <div className="tbadge">{off ? 'OFF' : badge}</div>
      </div>
      {off ? (
        <div className="term-body toff">
          <p>it is now safe to turn off your computer.</p>
          <button type="button" className="tcmd" autoFocus onClick={() => { returning.current = true; setOff(false); setBlocks([]); }}>turn it back on</button>
        </div>
      ) : program ? (
        <div className="term-body playing">
          <Suspense fallback={null}>
            <Player key={program.name} name={program.name} move={program.move} onDone={stopped} />
          </Suspense>
        </div>
      ) : (
        <>
        <div className="term-body" ref={bodyRef}>
          {!wiped && (
            <>
              {lines.map((l, i) => (
                <IntroLine key={i} line={l} state={i < shown ? 'on' : i === shown && typed ? 'typing' : 'off'} typed={typed} />
              ))}
              {opening && <IntroLine line={{ k: '$', v: opening.cmd }} state={opened ? 'on' : 'typing'} typed={typed} />}
              {opening && opened && <Output out={opening.out} run={press} />}
              {ready && <IntroLine line={{ k: ' ', v: 'your turn. it all works.' }} state="on" />}
            </>
          )}

          <div role="log" aria-label="Terminal output">
            {blocks.map((b) => ('echo' in b ? (
              <div key={b.id} className="tline on" data-echo>
                <span className="tk">{b.prompt}</span>
                <span className="tv">{b.echo || '\u00A0'}</span>
              </div>
            ) : <Output key={b.id} out={b.out} run={press} />))}
          </div>

          {ready && (
            <div className={`tline on prompt ${focused ? 'live' : 'idle'}`}>
              <span className="tk">{question?.prompt ?? '$'}</span>
              <span className="tv tinput">
                <span className="typed" aria-hidden="true">{input}</span>
                <span className="caret" aria-hidden="true" />
                {next && <span className="tnext" aria-hidden="true">{next}<span className="hint">enter runs it</span></span>}
              </span>
              <input
                ref={inputRef}
                className="thidden"
                type="text"
                value={input}
                onChange={(e) => { setInput(e.target.value); setHistIdx(-1); }}
                onKeyDown={onKeyDown}
                onFocus={() => {
                  setFocused(true);
                  offeredAt.current = performance.now();
                  loadShell().then((s) => { shell.current = s; s.warm(); }).catch(() => {});
                }}
                onBlur={() => setFocused(false)}
                aria-label={question ? 'Terminal. Your answer' : `Terminal. Type help for the commands${next ? `, or press enter to run ${next}` : ''}`}
                enterKeyHint="go"
                autoComplete="off"
                autoCorrect="off"
                autoCapitalize="off"
                spellCheck={false}
              />
            </div>
          )}
        </div>
        <div className="tkeys" role="group" aria-label="Commands to try">
          <span aria-hidden="true">try one:</span>
          <button type="button" className="tcmd go" onClick={startElse}>again, something else</button>
          {KEYS.map((c) => <button key={c} type="button" className="tcmd" onClick={() => start(c)}>{c}</button>)}
        </div>
        </>
      )}

      <style>{`
      .term {
        border: 1px solid var(--line);
        border-radius: var(--radius-lg);
        background: linear-gradient(180deg, var(--bg), var(--panel));
        overflow: hidden;
        box-shadow: var(--shadow-crt);
        transition: border-color .18s ease, box-shadow .18s ease;
      }
      /* lights up when it is the visitor's turn */
      .term.ready {
        cursor: text;
        border-color: var(--accent);
        box-shadow: var(--shadow-crt), 0 0 28px color-mix(in oklab, var(--accent) 12%, transparent);
      }
      .term.focused {
        border-color: var(--accent);
        box-shadow:
          var(--shadow-crt),
          0 0 0 1px var(--accent),
          0 0 28px color-mix(in oklab, var(--accent) 18%, transparent);
      }
      .term-head {
        display: grid;
        grid-template-columns: auto 1fr auto;
        align-items: center;
        gap: 10px;
        padding: 8px 12px;
        border-bottom: 1px solid var(--line);
        background: rgba(255,255,255,.02);
      }
      .term:focus { outline: none; }
      .tdots { display: flex; margin: -4px -7px; }
      .tdots button {
        width: 24px; height: 24px; padding: 7px;
        border: 0; border-radius: 50%;
        background: var(--dot) content-box;
        cursor: pointer;
      }
      .tdots button:hover:not(:disabled) { padding: 6px; }
      .tdots button:focus-visible { outline-offset: -2px; }
      .tdots button:disabled { opacity: .4; cursor: default; }
      .tdots .r { --dot: #ff5f57; }
      .tdots .y { --dot: #febc2e; }
      .tdots .g { --dot: #28c840; }
      .tname { text-align: center; font-family: var(--mono-ui); font-size: var(--t-xs); color: var(--ink-muted); letter-spacing: .04em; }
      .tbadge {
        font-family: var(--mono-ui); font-size: var(--t-xs); letter-spacing: .06em;
        color: var(--accent);
        border: 1px solid color-mix(in oklab, var(--accent) 40%, var(--line));
        padding: 2px 6px; border-radius: 2px;
        transition: color .15s ease, border-color .15s ease;
      }
      .term-body {
        padding: 20px 22px 24px;
        font-family: var(--mono-body); font-size: var(--t-s); line-height: 1.6; color: var(--ink);
        /* room for the intro, the tallest cow and the prompt */
        height: 380px;
        overflow-y: auto;
        position: relative;
      }
      .term.small .term-body, .term.small .tkeys { display: none; }
      /* on a phone an inner scroller fights the page, so the window grows instead */
      @media (max-width: 900px) {
        .term-body { height: auto; min-height: 392px; padding: 16px; }
        .tbadge { display: none; }
      }

      /* the green button */
      .term.full {
        position: fixed; inset: 0; z-index: 100;
        display: flex; flex-direction: column;
        height: 100dvh;
        border: 0; border-radius: 0;
        animation: none;
      }
      .term.full .term-body { flex: 1; height: auto; min-height: 0; overflow-y: auto; }

      /* a program has the window */
      .term-body.playing { padding: 0; overflow: hidden; }
      /* these take the place of the row of commands too, so the page stays where it is */
      .term:not(.full) :is(.playing, .toff) { height: 431px; }
      @media (max-width: 900px) {
        .term:not(.full) :is(.playing, .toff) { height: min(528px, calc(100dvh - var(--top-h) - 56px)); min-height: 280px; }
      }
      .tplay { height: 100%; display: flex; flex-direction: column; cursor: default; }
      .tplay:focus { outline: none; }
      .tplay canvas {
        flex: 1; min-height: 0; width: 100%;
        display: block;
        font-family: var(--mono-body);
        user-select: none; -webkit-user-select: none;
      }
      .tplay-bar {
        display: flex; align-items: center; justify-content: flex-end; gap: 10px;
        padding: 6px 12px;
        border-top: 1px solid var(--line);
        font-size: var(--t-xs); color: var(--ink-muted);
      }
      .tplay-bar span { margin-right: auto; }
      .tplay-bar kbd { font: inherit; color: var(--ink-muted); }

      /* the red button */
      .term-body.toff {
        display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 20px;
        text-align: center; color: var(--amber);
        cursor: default;
      }
      .toff p { margin: 0; font-size: var(--t-l); }
      .tline {
        display: grid; grid-template-columns: 18px 1fr; gap: 8px;
        padding: 3px 0;
        min-height: 24px;
      }
      /* not drawn yet, but there for screen readers */
      .tline.off { opacity: 0; }
      @media (prefers-reduced-motion: reduce) { .tline.off { opacity: 1; } }
      .tline.on  { animation: termIn .22s cubic-bezier(.2,.7,.2,1) both; }
      @keyframes termIn { from { opacity: 0; transform: translateY(2px); } }
      .tk { color: var(--accent); }
      .tv { white-space: pre-wrap; word-break: break-word; }
      .tline.accent .tv { color: var(--accent); text-shadow: 0 0 6px color-mix(in oklab, var(--accent) 35%, transparent); }
      .tline.cyan .tv { color: var(--cyan); }
      .tline.dim .tv { color: var(--ink-muted); }
      .tline.red .tv { color: var(--red); }
      .tline.cyan a { color: inherit; }
      .tline a { display: inline-block; text-decoration: underline; text-underline-offset: 3px; text-decoration-color: color-mix(in oklab, currentColor 45%, transparent); }
      .tline a:hover { text-decoration-color: currentColor; }
      .term { scroll-margin: calc(var(--top-h) + 8px) 0 8px; }
      [data-echo] { scroll-margin-top: calc(var(--top-h) + 8px); }
      /* drawings: the rows have to touch */
      .tart { padding: 4px 0; }
      .tart .tline { padding: 0; min-height: 0; line-height: 1.3; }

      .tline.rainbow { --a: #ff8a80; --b: #ffb454; --c: #e6e05c; --d: #6ee787; --e: #7dd3fc; --f: #d2a8ff; }
      html[data-theme="light"] .tline.rainbow { --a: #a8261d; --b: #7f4700; --c: #5f5600; --d: #0a6238; --e: #0b5f80; --f: #6a32ad; }
      .tline.rainbow .tt, .tline.rainbow a {
        color: transparent;
        background: linear-gradient(90deg, var(--a), var(--b), var(--c), var(--d), var(--e), var(--f), var(--a)) calc(var(--row) * -2ch) 0 / 48ch 100%;
        -webkit-background-clip: text; background-clip: text;
      }
      @media (forced-colors: active) { .tline.rainbow .tt, .tline.rainbow a { color: CanvasText; background: none; } }

      /* commands that can be pressed */
      .tcmds { display: flex; flex-wrap: wrap; gap: 6px; padding: 4px 0; }
      .tcmd {
        min-height: 28px; padding: 0 9px;
        border: 1px solid color-mix(in oklab, var(--accent) 40%, var(--line)); border-radius: 3px;
        background: none; color: var(--accent);
        font: inherit; font-size: var(--t-xs); line-height: 1.4;
        cursor: pointer;
      }
      .tcmd:hover { background: color-mix(in oklab, var(--accent) 14%, transparent); }
      @media (pointer: coarse) { .tline a { padding: 7px 0; } .tcmds { gap: 8px; } .tcmd { min-height: 38px; padding: 0 12px; } }

      /* the commands under the prompt */
      .tkeys {
        display: flex; flex-wrap: wrap; align-items: center; gap: 8px;
        padding: 10px 22px;
        border-top: 1px solid var(--line);
        background: color-mix(in oklab, var(--accent) 7%, var(--panel));
        font-family: var(--mono-body); font-size: var(--t-xs); line-height: 1.4; color: var(--ink-dim);
        cursor: default;
      }
      .tkeys > span { margin-right: 4px; }
      .tkeys .tcmd { min-height: 30px; }
      .tcmd.go { background: var(--accent); border-color: var(--accent); color: var(--bg); font-weight: 600; }
      .tcmd.go:hover { background: color-mix(in oklab, var(--accent) 86%, var(--ink)); }
      @media (max-width: 900px) {
        .tkeys { padding: 12px 16px 14px; }
        .tkeys > span { width: 100%; margin: 0; }
      }
      @media (pointer: coarse) { .tkeys .tcmd { min-height: 40px; } }

      .prompt { position: relative; }
      .tinput { display: inline-flex; align-items: center; gap: 0; min-height: 1.1em; }
      .typed { color: var(--ink); }
      .caret {
        display: inline-block;
        width: 1ch; height: 1.1em;
        background: var(--accent);
        margin-left: 1px;
        vertical-align: -2px;
      }
      .prompt.live .caret { animation: termblink 1.05s steps(2) infinite; }
      .prompt.idle .caret {
        animation: termblink 1.2s steps(2) 3;
      }
      .caret.writing {
        animation: termblink .9s steps(2) infinite;
        margin-left: 0;
      }
      @keyframes termblink { 50% { opacity: 0; } }

      .tnext { color: var(--ink-muted); }
      .hint { margin-left: 20px; font-size: var(--t-xs); }
      @media (pointer: coarse) { .hint { display: none; } }
      .thidden {
        position: absolute;
        inset: 0;
        width: 100%; height: 100%;
        opacity: 0;
        border: 0;
        background: transparent;
        padding: 0;
        margin: 0;
        pointer-events: none;
      }
      `}</style>
    </div>
  );
}
