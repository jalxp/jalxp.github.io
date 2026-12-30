export type Tone = 'accent' | 'cyan' | 'red' | 'dim' | 'rainbow';

export interface Line {
  t: string;
  tone?: Tone;
  href?: string;
  /** commands shown as buttons, so nobody has to type on a phone */
  cmds?: readonly string[];
}

export interface Out {
  lines: Line[];
  /** set for drawings: kept unwrapped, and this is what a screen reader hears instead */
  alt?: string;
}

/** what a command may return; `toOut` in shell.ts makes an Out of it */
export type Result = Out | Line | string | readonly (Line | string)[] | void;

/** whatever is running the command: the terminal window or the browser console */
export interface Ctx {
  cols: number;
  history: readonly string[];
  /** print something later, outside the command that is running */
  say(r: Result): void;
  clear(): void;
  go(href: string): void;
  /** hand the window to a full-screen program */
  play(name: string, args: readonly string[]): Result;
  /** take over the prompt until `answer` returns done */
  ask(prompt: string, answer: (text: string) => { out?: Result; done?: boolean }): Result;
  /** toggle the full-size window */
  full(): Result;
}

export interface Call {
  args: string[];
  /** what came through the pipe, or null */
  stdin: Out | null;
  cx: Ctx;
}

export interface Command {
  about: string;
  usage?: string;
  /** left out of `help` and of tab completion */
  hidden?: boolean;
  /** running it finds this easter egg */
  egg?: string;
  run(c: Call): Result | Promise<Result>;
}

/** one character grid; colours are tones so the programs follow the theme */
export interface Screen {
  cols: number;
  rows: number;
  /** the visitor asked for less motion */
  still: boolean;
  put(x: number, y: number, s: string, tone?: Tone | 'ink', alpha?: number): void;
}

export interface Program {
  /** read out when it starts */
  alt: string;
  fps: number;
  /** shown next to the stop button */
  hint?: string;
  /** frames to run before the picture is worth looking at, for the still version */
  warmup?: number;
  /** runs even with reduced motion: a game, or something that barely moves */
  calm?: boolean;
  /** swiping steers it, so the page must not scroll under the finger */
  swipe?: boolean;
  init(cols: number, rows: number): void;
  /** draw one frame; return true when it is over */
  frame(s: Screen, seconds: number): boolean | void;
  key?(k: string): void;
  /** spoken whenever it changes */
  live?(): string;
  /** printed after it stops */
  bye?(): Result;
}
