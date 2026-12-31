// words and letters: nothing in here touches the page

export const pick = <T,>(list: readonly T[]): T => list[Math.floor(Math.random() * list.length)];

export const FORTUNES = [
  'it works on my homelab.',
  'the bug is always in the last place you look, because then you stop looking.',
  'commit early, commit often, go outside.',
  'a todo from 2019 is not a todo. it is a memory.',
  'you will soon rename a variable and feel much better.',
  'the cloud is someone else’s computer. the homelab is your own problem.',
  'someone, somewhere, is glad you wrote that comment.',
  'the documentation was right. it usually is.',
  'an empty state is a chance to be kind.',
  'the simplest version that works is allowed to be the last version.',
  'if it hurts to deploy on fridays, you know what to do on thursdays.',
  'you do not need another container.',
  'you will find what you are looking for in the second page of logs.',
  'a good error message is a small apology.',
  'nobody has ever regretted a backup.',
  'delete the code. git remembers.',
  'the build is slow so that you can stretch.',
  'today is a good day to read the changelog.',
  'no router was ever improved by shouting at it.',
  'your future self has read this commit message and has questions.',
  'if you name it temp, it will outlive you.',
  'one more level, then bed.',
  'the cat is asleep on the keyboard. respect the cat.',
  'ship it, then sleep on it. not the other way around.',
];

export const COMPLIMENTS = [
  'you read things properly. most people scroll.',
  'you have excellent taste in terminals.',
  'you are the sort of person who tries the odd command. keep that.',
  'the way you typed that was very elegant.',
  'whatever you are building, i hope it goes well.',
  'you are doing better than your open tabs suggest.',
  'someone is happier today because of a thing you made.',
  'you would be good company in a long build.',
  'your curiosity is showing. it suits you.',
  'you left this page nicer than you found it.',
  'good question. good person asking it.',
  'you do not have to be productive to be welcome here.',
];

export const SMALL_THINGS = [
  'drink a glass of water. a real one.',
  'write to someone you have not heard from in a while.',
  'look at something far away for twenty seconds.',
  'close three tabs. you know which ones.',
  'tell someone exactly what you liked about their work.',
  'put on the album you knew by heart at fifteen.',
  'stand up. stretch. that was the whole task.',
  'back up the photos you would miss.',
  'go outside and find one cat.',
  'thank whoever maintains your favourite library.',
  'stop five minutes early today.',
];

export const WAYS_DOWN = [
  'level -1. pipes, warm to the touch.',
  'level -2. a corridor. the lights know you are here.',
  'level -4. you did not see a level -3.',
  'level -9. a stair built for someone with longer legs.',
  'level -40. a door. behind it, a wall. behind the wall, more stairs.',
  'level -256. the numbers on the wall have started again from zero.',
  'level -1024. something is still building, far below. it never got the message to stop.',
  'level -65535. you find a terminal. it is this one.',
];

/** break text at spaces so that no line is longer than `width` */
export function wrap(text: string, width: number): string[] {
  const rows: string[] = [];
  let row = '';
  for (let word of text.split(/\s+/).filter(Boolean)) {
    while (word.length > width) {
      if (row) { rows.push(row); row = ''; }
      rows.push(word.slice(0, width));
      word = word.slice(width);
    }
    if (row && row.length + 1 + word.length > width) { rows.push(row); row = word; }
    else row = row ? `${row} ${word}` : word;
  }
  if (row || !rows.length) rows.push(row);
  return rows;
}

// the flags are the real ones from cowsay
export const COW_EYES: Record<string, string> = {
  '-b': '==', '-d': 'xx', '-g': '$$', '-p': '@@', '-s': '**', '-t': '--', '-w': 'OO', '-y': '..',
};

export function cow(rows: readonly string[], eyes = 'oo', thinks = false): string[] {
  const w = Math.max(...rows.map((r) => r.length));
  const line = thinks ? 'o' : '\\';
  const edge = (i: number): [string, string] => {
    if (thinks) return ['(', ')'];
    if (rows.length === 1) return ['<', '>'];
    if (i === 0) return ['/', '\\'];
    return i === rows.length - 1 ? ['\\', '/'] : ['|', '|'];
  };
  return [
    ` ${'_'.repeat(w + 2)}`,
    ...rows.map((r, i) => `${edge(i)[0]} ${r.padEnd(w)} ${edge(i)[1]}`),
    ` ${'-'.repeat(w + 2)}`,
    `        ${line}   ^__^`,
    `         ${line}  (${eyes})\\_______`,
    '            (__)\\       )\\/\\',
    '                ||----w |',
    '                ||     ||',
  ];
}

// five rows a letter, 1 is ink
const LETTERS: Record<string, string> = {
  A: '01110/10001/11111/10001/10001', B: '11110/10001/11110/10001/11110', C: '01111/10000/10000/10000/01111',
  D: '11110/10001/10001/10001/11110', E: '11111/10000/11110/10000/11111', F: '11111/10000/11110/10000/10000',
  G: '01111/10000/10011/10001/01111', H: '10001/10001/11111/10001/10001', I: '111/010/010/010/111',
  J: '00111/00010/00010/10010/01100', K: '10010/10100/11000/10100/10010', L: '10000/10000/10000/10000/11111',
  M: '10001/11011/10101/10001/10001', N: '10001/11001/10101/10011/10001', O: '01110/10001/10001/10001/01110',
  P: '11110/10001/11110/10000/10000', Q: '01110/10001/10001/10010/01101', R: '11110/10001/11110/10010/10001',
  S: '01111/10000/01110/00001/11110', T: '11111/00100/00100/00100/00100', U: '10001/10001/10001/10001/01110',
  V: '10001/10001/10001/01010/00100', W: '10001/10001/10101/11011/10001', X: '10001/01010/00100/01010/10001',
  Y: '10001/01010/00100/00100/00100', Z: '11111/00010/00100/01000/11111',
  0: '01110/10011/10101/11001/01110', 1: '010/110/010/010/111', 2: '11110/00001/01110/10000/11111',
  3: '11110/00001/01110/00001/11110', 4: '10010/10010/11111/00010/00010', 5: '11111/10000/11110/00001/11110',
  6: '01110/10000/11110/10001/01110', 7: '11111/00001/00010/00100/00100', 8: '01110/10001/01110/10001/01110',
  9: '01110/10001/01111/00001/01110',
  '{': '011/010/110/010/011', '}': '110/010/011/010/110', '!': '1/1/1/0/1', '?': '1110/0001/0110/0000/0100',
  '.': '0/0/0/0/1', ',': '00/00/00/01/10', '-': '000/000/111/000/000', ':': '0/1/0/1/0', "'": '1/1/0/0/0',
  '♥': '01010/11111/11111/01110/00100', ' ': '000/000/000/000/000',
};

/** big letters, broken into as many rows of letters as the width needs */
export function banner(text: string, cols: number): string[] {
  const glyphs = [...text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase()]
    .map((c) => (LETTERS[c] ?? LETTERS['?']).split('/').map((r) => r.replace(/0/g, ' ').replace(/1/g, '#')));
  const out: string[] = [];
  let rows = ['', '', '', '', ''];
  const flush = () => {
    if (!rows[0]) return;
    if (out.length) out.push('');
    out.push(...rows.map((r) => r.trimEnd()));
    rows = ['', '', '', '', ''];
  };
  for (const g of glyphs) {
    if (rows[0].length + g[0].length > cols) flush();
    rows = rows.map((r, i) => `${r}${g[i]} `);
  }
  flush();
  return out;
}

export const rot13 = (s: string) =>
  s.replace(/[a-z]/gi, (c) => {
    const base = c <= 'Z' ? 65 : 97;
    return String.fromCharCode(((c.charCodeAt(0) - base + 13) % 26) + base);
  });

/** how many single-letter changes apart two words are */
export function distance(a: string, b: string): number {
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    for (let j = 1; j <= b.length; j++) {
      row[j] = Math.min(prev[j] + 1, row[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    prev = row;
  }
  return prev[b.length];
}
