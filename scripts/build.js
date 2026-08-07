#!/usr/bin/env node
/**
 * NASDANQ — Board builder
 *
 * Reads memes/index.json and regenerates the generated regions of index.html
 * and README.md. Zero dependencies, fully deterministic (quotes are derived
 * from a hash of the ticker, so the same listings always produce the same
 * diff — no Math.random() in committed output).
 *
 *   node scripts/build.js
 */

const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const INDEX_JSON = path.join(ROOT, 'memes', 'index.json');
const HTML = path.join(ROOT, 'index.html');
const README = path.join(ROOT, 'README.md');

const esc = (s) =>
  String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** Stable 32-bit hash — the entire NASDANQ pricing model. */
function hash(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** Every quote on this exchange is a hash. So are most real ones, arguably. */
function quote(ticker) {
  const h = hash(ticker);
  const price = ((h % 90000) / 100 + 1.37).toFixed(2);
  const change = (((h >>> 8) % 4200) / 100 - 18).toFixed(2);
  const volume = ((h >>> 5) % 9000) + 420;
  return { price, change: Number(change), volume };
}

function load() {
  const data = JSON.parse(fs.readFileSync(INDEX_JSON, 'utf8'));
  if (!Array.isArray(data.listings)) throw new Error('memes/index.json: missing "listings" array');
  return data.listings;
}

function replaceRegion(source, marker, body, file) {
  const start = `<!-- ${marker}:start -->`;
  const end = `<!-- ${marker}:end -->`;
  const re = new RegExp(`${start}[\\s\\S]*?${end}`);
  if (!re.test(source)) throw new Error(`${file}: missing region markers for "${marker}"`);
  return source.replace(re, `${start}\n${body}\n${end}`);
}

function cardHtml(m) {
  const q = quote(m.ticker);
  const dir = q.change >= 0 ? 'up' : 'down';
  const arrow = q.change >= 0 ? '▲' : '▼';
  return `        <article class="asset ${dir}">
          <div class="asset__frame">
            <img src="memes/${esc(m.file)}" alt="${esc(m.name)}" loading="lazy" />
            <span class="asset__sector">${esc(m.sector || 'SPECULATIVE')}</span>
          </div>
          <header class="asset__head">
            <h3>$${esc(m.ticker)}</h3>
            <span class="asset__quote">${q.price} <em>${arrow} ${Math.abs(q.change).toFixed(2)}%</em></span>
          </header>
          <p class="asset__name">${esc(m.name)}</p>
          <p class="asset__blurb">${esc(m.blurb)}</p>
          <footer class="asset__foot">
            <span>deposited by ${esc(m.author)}</span>
            <span>vol ${q.volume.toLocaleString('en-US')}</span>
          </footer>
        </article>`;
}

function tapeHtml(listings) {
  const items = listings
    .map((m) => {
      const q = quote(m.ticker);
      const dir = q.change >= 0 ? 'up' : 'down';
      const arrow = q.change >= 0 ? '▲' : '▼';
      return `<span class="tape__item"><b>$${esc(m.ticker)}</b> ${q.price} <i class="${dir}">${arrow} ${Math.abs(
        q.change
      ).toFixed(2)}%</i></span>`;
    })
    .join('\n        ');
  // Duplicated once so the marquee loop has no visible seam.
  return `        ${items}\n        ${items}`;
}

function readmeTable(listings) {
  const rows = listings
    .map((m) => {
      const q = quote(m.ticker);
      const arrow = q.change >= 0 ? '🟢 ▲' : '🔴 ▼';
      return `| \`$${m.ticker}\` | ${m.name} | ${m.sector || 'SPECULATIVE'} | ${q.price} | ${arrow} ${Math.abs(
        q.change
      ).toFixed(2)}% | ${m.author} |`;
    })
    .join('\n');
  return [
    '| Ticker | Meme | Sector | Last | Change | Deposited by |',
    '| --- | --- | --- | ---: | ---: | --- |',
    rows,
  ].join('\n');
}

function main() {
  const listings = load();

  let html = fs.readFileSync(HTML, 'utf8');
  html = replaceRegion(html, 'listings', cardHtml ? listings.map(cardHtml).join('\n') : '', 'index.html');
  html = replaceRegion(html, 'tape', tapeHtml(listings), 'index.html');
  html = html.replace(/(<span id="listed-count">)[^<]*(<\/span>)/, `$1${listings.length}$2`);
  fs.writeFileSync(HTML, html);

  let readme = fs.readFileSync(README, 'utf8');
  readme = replaceRegion(readme, 'listings', readmeTable(listings), 'README.md');
  fs.writeFileSync(README, readme);

  console.log(`  ✓ board rebuilt — ${listings.length} meme(s) listed`);
  console.log(`  ✓ index.html`);
  console.log(`  ✓ README.md`);
}

main();
