import { dayNote } from './days';
import { COMPLIMENTS, FORTUNES, SMALL_THINGS, banner, cow, pick, wrap } from './text';
import type { Out } from './types';

export interface Opening { cmd: string; out: Out }

const rainbow = (rows: string[], alt: string): Out => ({ alt, lines: rows.map((t) => ({ t, tone: 'rainbow' })) });

/**
 * what the terminal runs by itself when the page opens. it is put together from
 * the same parts as the real commands, because the whole shell is only fetched
 * once somebody uses it, and because nobody has earned an easter egg yet.
 * typing the same command has to give the same thing: keep them in step.
 */
export function opening(cols: number): Opening {
  const width = Math.min(40, cols - 4);
  // the window has room for this many without scrolling
  const most = cols < 44 ? 3 : 2;
  const says = (cmd: string, texts: readonly string[], thinks = false): Opening => {
    const short = texts.filter((t) => wrap(t, width).length <= most);
    const rows = wrap(pick(short.length ? short : texts), width);
    return { cmd, out: rainbow(cow(rows, 'oo', thinks), `a cow ${thinks ? 'thinks' : 'says'}: ${rows.join(' ')}`) };
  };

  const note = dayNote();
  if (note) return says('motd | cowsay | lolcat', [note]);
  return pick([
    () => says('fortune | cowsay | lolcat', FORTUNES),
    () => says('compliment | cowsay | lolcat', COMPLIMENTS),
    () => says('today | cowthink | lolcat', SMALL_THINGS, true),
    () => ({ cmd: 'banner olá | lolcat', out: rainbow(banner('olá', cols), 'in big letters: olá') }),
  ])();
}
