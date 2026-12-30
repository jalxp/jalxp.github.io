import { useEffect, useRef, useState } from 'react';

interface MenuItem { key: string; label: string; href: string }

interface Props {
  menu: readonly MenuItem[];
}

const KEY = 'jaPortfolio:prefs';

export default function HelpOverlay({ menu }: Props) {
  // a native modal dialog: it takes focus, keeps it, closes on Esc and gives it back
  const dialog = useRef<HTMLDialogElement>(null);
  const [shortcuts, setShortcuts] = useState(true);

  useEffect(() => {
    const root = document.documentElement;
    setShortcuts(root.dataset.shortcuts !== 'off');

    const onKey = (e: KeyboardEvent) => {
      if (e.key !== '?' || e.metaKey || e.ctrlKey || e.altKey) return;
      if (root.dataset.shortcuts === 'off') return;
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) return;
      e.preventDefault();
      if (dialog.current?.open) dialog.current.close();
      else dialog.current?.showModal();
    };
    const onClick = (e: MouseEvent) => {
      if ((e.target as Element | null)?.closest?.('[data-help]')) dialog.current?.showModal();
    };
    document.addEventListener('keydown', onKey);
    document.addEventListener('click', onClick);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('click', onClick);
    };
  }, []);

  const toggle = () => {
    const next = !shortcuts;
    setShortcuts(next);
    if (next) delete document.documentElement.dataset.shortcuts;
    else document.documentElement.dataset.shortcuts = 'off';
    try {
      const prefs = JSON.parse(localStorage.getItem(KEY) || '{}');
      localStorage.setItem(KEY, JSON.stringify({ ...prefs, shortcuts: next }));
    } catch {}
  };

  return (
    <dialog
      ref={dialog}
      className="help"
      aria-labelledby="help-title"
      onClick={(e) => { if (e.target === e.currentTarget) e.currentTarget.close(); }}
    >
      <div className="help-box">
        <div className="help-head">
          <h2 id="help-title">// keyboard.help</h2>
          <button type="button" onClick={() => dialog.current?.close()}>close</button>
        </div>

        <ul>
          {menu.map((m) => (
            <li key={m.key}><kbd>{m.key}</kbd>{m.label}</li>
          ))}
          <li><kbd>?</kbd>this help</li>
        </ul>

        <div className="help-foot">
          <button type="button" role="switch" aria-checked={shortcuts} onClick={toggle}>
            single-key shortcuts: {shortcuts ? 'on' : 'off'}
          </button>
        </div>
      </div>

      <style>{`
        .help {
          width: min(440px, calc(100vw - 32px));
          padding: 0;
          border: 1px solid color-mix(in oklab, var(--accent) 40%, var(--line));
          border-radius: var(--radius-lg);
          background: var(--panel);
          color: var(--ink);
          font-family: var(--mono-ui);
          font-size: var(--t-s);
        }
        .help::backdrop { background: rgba(0, 0, 0, .65); }
        .help-head {
          display: flex; align-items: center; justify-content: space-between;
          padding: 8px 8px 8px 16px;
          border-bottom: 1px solid var(--line);
          background: var(--panel-2);
        }
        .help h2 { margin: 0; font-size: var(--t-s); font-weight: 400; color: var(--accent); }
        .help button {
          min-height: 38px;
          padding: 0 14px;
          border: 1px solid var(--line);
          border-radius: 3px;
          background: var(--panel);
          color: var(--ink-dim);
          font: inherit;
          cursor: pointer;
        }
        .help button:hover { color: var(--accent); border-color: var(--accent); }
        .help ul { list-style: none; margin: 0; padding: 14px 16px; }
        .help li { display: flex; align-items: center; gap: 14px; padding: 5px 0; }
        .help kbd {
          min-width: 32px;
          padding: 2px 6px;
          text-align: center;
          border: 1px solid var(--line);
          border-bottom-width: 2px;
          border-radius: 3px;
          background: var(--panel-2);
          font: inherit;
        }
        .help-foot { padding: 12px 16px; border-top: 1px dashed var(--line); }
      `}</style>
    </dialog>
  );
}
