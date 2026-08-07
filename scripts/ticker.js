#!/usr/bin/env node
/**
 * NASDANQ — terminal ticker
 *
 * Streams the board past your eyes with a random walk on top of the same
 * hash-derived open that scripts/build.js uses. The prices are fake. All of
 * them. That is the joke and also the disclosure.
 *
 *   node scripts/ticker.js            # scroll forever, Ctrl-C to stop
 *   node scripts/ticker.js --once     # print one snapshot and exit
 */

const fs = require('fs');
const path = require('path');

const INDEX = path.join(__dirname, '..', 'memes', 'index.json');
const ONCE = process.argv.includes('--once');
const TICK_MS = 900;

const c = {
  reset: '[0m', bold: '[1m', dim: '[2m',
  green: '[32m', red: '[31m', cyan: '[36m', violet: '[35m', gray: '[90m',
};

function hash(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function load() {
  let data;
  try {
    data = JSON.parse(fs.readFileSync(INDEX, 'utf8'));
  } catch (e) {
    console.error(`${c.red}Could not read memes/index.json:${c.reset} ${e.message}`);
    process.exit(1);
  }
  if (!Array.isArray(data.listings) || data.listings.length === 0) {
    console.error(`${c.red}No memes listed yet.${c.reset} Deposit one — see memes/README.md`);
    process.exit(1);
  }
  return data.listings.map((m) => {
    const h = hash(m.ticker);
    return { ...m, price: (h % 90000) / 100 + 1.37, open: (h % 90000) / 100 + 1.37 };
  });
}

function step(book) {
  for (const m of book) {
    // Geometric-ish random walk. Rigorous. Peer-reviewed by nobody.
    const drift = (Math.random() - 0.48) * 0.06;
    m.price = Math.max(0.01, m.price * (1 + drift));
  }
}

function pad(s, n) {
  s = String(s);
  return s.length >= n ? s.slice(0, n) : s + ' '.repeat(n - s.length);
}

function render(book) {
  const rows = book.map((m) => {
    const pct = ((m.price - m.open) / m.open) * 100;
    const up = pct >= 0;
    const col = up ? c.green : c.red;
    const arrow = up ? '▲' : '▼';
    const bar = '█'.repeat(Math.min(18, Math.max(1, Math.round(Math.abs(pct) / 1.4))));
    return (
      `  ${c.bold}${pad('$' + m.ticker, 8)}${c.reset}` +
      `${c.gray}${pad(m.name, 26)}${c.reset}` +
      `${pad(m.price.toFixed(2), 10)}` +
      `${col}${arrow} ${pad(Math.abs(pct).toFixed(2) + '%', 9)}${bar}${c.reset}`
    );
  });

  const header =
    `${c.violet}${c.bold}  NASDANQ${c.reset}${c.gray} · the open meme exchange · ` +
    `${book.length} listed · prices are fake${c.reset}\n` +
    `${c.gray}  ${'─'.repeat(72)}${c.reset}`;

  const footer =
    `${c.gray}  ${'─'.repeat(72)}\n` +
    `  Deposit your meme: memes/README.md   ·   No token exists. Nothing is for sale.${c.reset}`;

  return `\n${header}\n${rows.join('\n')}\n${footer}\n`;
}

function main() {
  const book = load();

  if (ONCE) {
    step(book); // otherwise every line reads 0.00% and the snapshot looks broken
    process.stdout.write(render(book));
    return;
  }

  process.stdout.write('[?25l'); // hide cursor
  const cleanup = () => {
    process.stdout.write('[?25h\n');
    process.exit(0);
  };
  process.on('SIGINT', cleanup);
  process.on('SIGTERM', cleanup);

  const draw = () => {
    process.stdout.write('[2J[H' + render(book));
  };

  draw();
  setInterval(() => {
    step(book);
    draw();
  }, TICK_MS);
}

main();
