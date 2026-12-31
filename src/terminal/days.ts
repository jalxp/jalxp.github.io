import { author } from '../config/author';

// a line for a few days of the year. tiny, because the home page always loads it
export function dayNote(d = new Date()): string | null {
  const m = d.getMonth() + 1;
  const day = d.getDate();
  const is = (mm: number, from: number, to = from) => m === mm && day >= from && day <= to;

  if (is(1, 1)) return 'feliz ano novo. thanks for spending a minute of it here.';
  if (is(12, 31)) return 'last day of the year. whatever you did not finish can wait.';
  if (is(12, 24, 26)) return 'boas festas. go and be with your people, the site will wait.';
  if (is(10, 31)) return 'it is a quiet night at the dam. a bit too quiet.';
  if (is(11, 11)) return 'dia de são martinho: roast chestnuts, and some sun if we are lucky.';
  if (is(2, 29)) return 'leap day. this line waited four years for its moment.';

  const since = new Date(author.since);
  const years = d.getFullYear() - since.getUTCFullYear();
  if (years > 0 && is(since.getUTCMonth() + 1, since.getUTCDate())) {
    return `${years} years of building ios apps for a living, today.`;
  }

  const dayOfYear = Math.round((Date.UTC(d.getFullYear(), m - 1, day) - Date.UTC(d.getFullYear(), 0, 1)) / 86400000) + 1;
  if (dayOfYear === 256) return "programmers' day. it is day 256 of the year, obviously.";
  if (d.getDay() === 5 && day === 13) return 'friday the 13th. nothing gets deployed today, on purpose.';
  return null;
}
