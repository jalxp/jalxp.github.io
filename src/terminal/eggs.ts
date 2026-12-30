import type { Line } from './types';
import { load, save } from './store';

// id → the hint `eggs` gives while it is still hidden
export const EGGS: Record<string, string> = {
  train: 'a typo with a timetable',
  rain: 'it rains upside down in some films',
  bluepill: 'there is a red one, so there must be another',
  plumber: 'join three commands with pipes',
  moo: 'one package manager has super cow powers',
  meow: 'cat, with nothing to read',
  purr: 'be kind to the cat',
  sudo: 'ask for more power',
  sandwich: 'ask for more power, politely, when hungry',
  wipe: 'try to delete everything',
  vim: 'get in, then get out',
  teapot: 'ask for a hot drink',
  leave: 'try to leave',
  red: 'press the red button',
  secret: 'some files start with a dot',
  finger: 'an old way to ask what someone is up to',
  nothing: 'there are several kinds of nothing in Objective-C',
  unwrap: "type the language, get the language's favourite error",
  gauge: 'read the gauge. then read it again',
  descend: 'go down. keep going down',
  arm: 'one hobby on the résumé has propellers',
  survey: 'see which networks are in range',
  quarter: 'coimbra, but fifteen minutes late',
  bomdia: 'say good morning in portuguese, at the right time of day',
  saudade: 'a portuguese word that famously does not translate',
  xyzzy: 'a magic word from 1976',
  corner: "leave the bouncing logo alone and wait. you'll know",
  bloom: 'be patient with something green',
  guest: 'come back another day',
  thanks: 'say something nice back',
  konami: 'up, up, down, down',
  console: 'browsers have a terminal too',
  source: "the page's source has a note with a word in it",
  humans: 'the credits have a word in them',
  robots: 'so does the note for the robots',
};

const TOTAL = Object.keys(EGGS).length;
let fresh: string[] = [];

export const foundEggs = () => (load().eggs ?? []).filter((id) => id in EGGS);

/** note a find; the shell announces it after the command that caused it */
export function discover(id: string): boolean {
  const had = foundEggs();
  if (!(id in EGGS) || had.includes(id)) return false;
  save({ eggs: [...had, id] });
  fresh.push(id);
  return true;
}

export function announce(): Line[] {
  const n = foundEggs().length;
  const lines: Line[] = fresh.map((id, i) => ({
    t: `+ easter egg ${n - fresh.length + i + 1} of ${TOTAL}: ${id}`,
    tone: 'accent',
  }));
  if (fresh.length && n === TOTAL) {
    lines.push({ t: "that was the last one. you've seen every corner of this place, and i'm glad you did.", tone: 'rainbow' });
  }
  fresh = [];
  return lines;
}

export function listEggs(): Line[] {
  const had = new Set(foundEggs());
  return [
    { t: `${had.size} of ${TOTAL} found`, tone: 'accent' },
    ...Object.entries(EGGS).map(([id, hint]): Line =>
      had.has(id) ? { t: `[x] ${id}` } : { t: `[ ] ${hint}`, tone: 'dim' }),
    { t: 'kept on this device only. eggs --reset starts over.', tone: 'dim' },
  ];
}
