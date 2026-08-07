#!/usr/bin/env node
/**
 * NASDANQ — board builder
 *
 * token.json and memes/index.json are the only sources of truth. This script
 * regenerates every place they appear — the meme wall and the contract address
 * on index.html, the gallery table and address in README.md — so the address
 * is typed exactly once in this repo and copied by a machine everywhere else.
 *
 *   node scripts/build.js
 *
 * Zero dependencies, fully deterministic.
 */

const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const HTML = path.join(ROOT, 'index.html');
const README = path.join(ROOT, 'README.md');

const esc = (s) =>
  String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/**
 * Pick the banner and the logo off disk, raster first.
 *
 * This is why swapping the artwork is a file drop and not a code change:
 * commit brand/banner.png and it wins over brand/banner.svg automatically,
 * everywhere it appears. Same for brand/logo.* over the coin mark.
 */
function resolveAsset(basename, fallback) {
  for (const ext of ['png', 'jpg', 'jpeg', 'webp', 'gif', 'svg']) {
    const rel = `brand/${basename}.${ext}`;
    if (fs.existsSync(path.join(ROOT, rel))) return rel;
  }
  return fallback;
}

function region(source, marker, body, file) {
  const start = `<!-- ${marker}:start -->`;
  const end = `<!-- ${marker}:end -->`;
  const re = new RegExp(`${start}[\\s\\S]*?${end}`);
  if (!re.test(source)) throw new Error(`${file}: missing region markers for "${marker}"`);
  return source.replace(re, `${start}\n${body}\n${end}`);
}

function cardHtml(m) {
  return `        <figure class="meme">
          <div class="meme__frame">
            <img src="memes/${esc(m.file)}" alt="${esc(m.title)}" loading="lazy" />
          </div>
          <figcaption>
            <h3>${esc(m.title)}</h3>
            <p>${esc(m.caption)}</p>
            <span>deposited by ${esc(m.author)}</span>
          </figcaption>
        </figure>`;
}

/** The tape carries identity, not prices — this project publishes no quotes. */
function tapeHtml(token, count) {
  const short = `${token.address.slice(0, 10)}…${token.address.slice(-8)}`;
  const items = [
    `<span class="tape__item"><b>${esc(token.ticker)}</b> the original launchpool</span>`,
    `<span class="tape__item">CA <b>${esc(short)}</b></span>`,
    `<span class="tape__item">${count} meme${count === 1 ? '' : 's'} in the vault</span>`,
    `<span class="tape__item">deposit window <b class="on">OPEN</b></span>`,
    `<span class="tape__item">anyone can deposit · no account · no wallet</span>`,
    `<span class="tape__item">the memes are the asset</span>`,
  ].join('\n        ');
  // Duplicated so the marquee loop has no visible seam.
  return `        ${items}\n        ${items}`;
}

function readmeGallery(memes) {
  const rows = memes
    .map((m) => `| <img src="memes/${m.file}" width="120" alt="${m.title}"> | **${m.title}** | ${m.caption} | ${m.author} |`)
    .join('\n');
  return ['| | Meme | Caption | Deposited by |', '| :---: | --- | --- | --- |', rows].join('\n');
}

function main() {
  const token = JSON.parse(fs.readFileSync(path.join(ROOT, 'token.json'), 'utf8'));
  const data = JSON.parse(fs.readFileSync(path.join(ROOT, 'memes', 'index.json'), 'utf8'));
  const memes = data.memes;
  if (!Array.isArray(memes)) throw new Error('memes/index.json: missing "memes" array');

  const banner = resolveAsset('banner', 'brand/banner.svg');
  const logo = resolveAsset('logo', 'brand/coin.svg');

  let html = fs.readFileSync(HTML, 'utf8');
  html = region(
    html,
    'banner',
    `      <img src="${banner}" alt="NASDANQ — the original launchpool" />`,
    'index.html'
  );
  html = region(
    html,
    'logo',
    `    <img class="hero__coin" src="${logo}" alt="NASDANQ logo" />`,
    'index.html'
  );
  html = region(html, 'vault', memes.map(cardHtml).join('\n'), 'index.html');
  html = region(html, 'tape', tapeHtml(token, memes.length), 'index.html');
  html = html.replace(/(<span id="meme-count">)[^<]*(<\/span>)/g, `$1${memes.length}$2`);
  // The address is written by machine, in full, everywhere it appears.
  html = html.replace(/0x[0-9a-fA-F]{40}/g, token.address);
  fs.writeFileSync(HTML, html);

  let readme = fs.readFileSync(README, 'utf8');
  readme = region(
    readme,
    'banner',
    `<img src="${banner}" alt="NASDANQ — the original launchpool" width="900">`,
    'README.md'
  );
  readme = region(readme, 'vault', readmeGallery(memes), 'README.md');
  readme = readme.replace(/0x[0-9a-fA-F]{40}/g, token.address);
  fs.writeFileSync(README, readme);

  console.log(`  ✓ banner: ${banner}`);
  console.log(`  ✓ logo:   ${logo}`);
  console.log(`  ✓ ${memes.length} meme(s) on the board`);
  console.log(`  ✓ ${token.ticker} — ${token.address}`);
  console.log(`  ✓ index.html`);
  console.log(`  ✓ README.md`);
}

main();
