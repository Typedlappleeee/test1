#!/usr/bin/env node
/**
 * NASDANQ — vault validator
 *
 * Checks every meme deposited in memes/index.json, and enforces the one rule
 * this project will not bend on: there is exactly one token here, $NASDANQ,
 * and exactly one contract address — the one in token.json. Any other address
 * appearing anywhere in the repo is treated as an attempt to slip a different
 * token in front of this audience, and fails the build.
 *
 *   node scripts/validate.js
 *
 * Zero dependencies.
 */

const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const MEMES = path.join(ROOT, 'memes');
const INDEX = path.join(MEMES, 'index.json');

const MAX_BYTES = 512 * 1024;
const OK_EXT = ['.svg', '.png', '.jpg', '.jpeg', '.gif', '.webp'];

const errors = [];
const warnings = [];
const fail = (m) => errors.push(m);
const warn = (m) => warnings.push(m);

function readJson(file, label) {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch (e) {
    fail(`${label} could not be read: ${e.message}`);
    if (e instanceof SyntaxError) fail(`Tip: a trailing comma after the last entry is the usual culprit.`);
    return null;
  }
}

function validateMeme(entry, i, seenIds, seenFiles) {
  const at = `meme #${i + 1}`;
  const id = entry && entry.id ? `${at} (${entry.id})` : at;

  if (typeof entry !== 'object' || entry === null || Array.isArray(entry)) {
    fail(`${at}: must be a JSON object.`);
    return;
  }

  for (const field of ['id', 'title', 'file', 'author', 'caption']) {
    if (typeof entry[field] !== 'string' || !entry[field].trim()) {
      fail(`${id}: "${field}" is required and must be a non-empty string.`);
    }
  }
  if (typeof entry.id !== 'string') return;

  if (!/^[a-z0-9][a-z0-9-]{1,38}$/.test(entry.id)) {
    fail(`${id}: id must be a lowercase slug, 2-39 chars, letters/digits/hyphens (got "${entry.id}").`);
  }
  if (seenIds.has(entry.id)) fail(`${id}: id "${entry.id}" is already used. Pick another.`);
  seenIds.add(entry.id);

  if (typeof entry.title === 'string' && entry.title.length > 48) {
    fail(`${id}: title must be 48 characters or fewer.`);
  }

  if (typeof entry.caption === 'string') {
    if (entry.caption.length > 160) {
      fail(`${id}: caption must be 160 characters or fewer (got ${entry.caption.length}).`);
    }
    if (!/[.!?]$/.test(entry.caption.trim())) warn(`${id}: caption reads better ending in punctuation.`);
  }

  if (typeof entry.author === 'string' && !/^@[A-Za-z0-9-]{1,39}$/.test(entry.author)) {
    fail(`${id}: author must be a GitHub handle like "@octocat".`);
  }

  if (entry.added !== undefined && !/^\d{4}-\d{2}-\d{2}$/.test(entry.added)) {
    fail(`${id}: "added" must look like YYYY-MM-DD.`);
  }

  if (typeof entry.file === 'string') {
    if (!entry.file.startsWith('assets/') || entry.file.includes('..')) {
      fail(`${id}: "file" must be a path inside memes/assets/ (got "${entry.file}").`);
      return;
    }
    const ext = path.extname(entry.file).toLowerCase();
    if (!OK_EXT.includes(ext)) {
      fail(`${id}: "${ext || 'no extension'}" is not an accepted format (${OK_EXT.join(', ')}).`);
    }
    const abs = path.join(MEMES, entry.file);
    if (!fs.existsSync(abs)) {
      fail(`${id}: memes/${entry.file} does not exist. Did you forget to commit the image?`);
      return;
    }
    const bytes = fs.statSync(abs).size;
    if (bytes > MAX_BYTES) {
      fail(`${id}: memes/${entry.file} is ${(bytes / 1024).toFixed(0)}KB, the limit is 512KB.`);
    }
    if (seenFiles.has(entry.file)) fail(`${id}: memes/${entry.file} is already in the vault.`);
    seenFiles.add(entry.file);
  }
}

/**
 * One token. One address. Nothing else gets published to these visitors.
 */
function validateSingleToken(token) {
  const canonical = token.address;
  const scan = [
    'index.html',
    'README.md',
    'BRAND.md',
    'CONTRIBUTING.md',
    'memes/README.md',
    'memes/index.json',
  ];

  for (const rel of scan) {
    const abs = path.join(ROOT, rel);
    if (!fs.existsSync(abs)) continue;
    const found = [...new Set(fs.readFileSync(abs, 'utf8').match(/0x[0-9a-fA-F]{40}/g) || [])];
    const foreign = found.filter((a) => a.toLowerCase() !== canonical.toLowerCase());
    if (foreign.length) {
      fail(`${rel}: publishes an address that is not $NASDANQ — ${foreign.join(', ')}. Only ${canonical} belongs here.`);
    }
    const wrongCase = found.filter((a) => a.toLowerCase() === canonical.toLowerCase() && a !== canonical);
    if (wrongCase.length) {
      fail(`${rel}: address is not in EIP-55 checksummed form. Use exactly ${canonical}.`);
    }
  }

  // Other tickers dressed up as tradeable assets are out of scope on purpose.
  const memeText = fs.readFileSync(INDEX, 'utf8');
  const tickers = [...new Set(memeText.match(/\$[A-Z]{2,10}\b/g) || [])].filter((t) => t !== '$NASDANQ');
  if (tickers.length) {
    fail(`memes/index.json mentions other tickers (${tickers.join(', ')}). This project covers $NASDANQ only.`);
  }
}

function findOrphans(seenFiles) {
  const dir = path.join(MEMES, 'assets');
  if (!fs.existsSync(dir)) return;
  for (const f of fs.readdirSync(dir)) {
    if (f.startsWith('.')) continue;
    if (!seenFiles.has(`assets/${f}`)) {
      warn(`memes/assets/${f} is committed but not in index.json — it will not show on the board.`);
    }
  }
}

function report(count) {
  const b = (s) => `[1m${s}[0m`;
  const red = (s) => `[31m${s}[0m`;
  const yel = (s) => `[33m${s}[0m`;
  const grn = (s) => `[32m${s}[0m`;

  console.log(b('\n  NASDANQ — VAULT VALIDATION\n  ' + '─'.repeat(52)));
  for (const w of warnings) console.log(`  ${yel('!')} ${w}`);
  for (const e of errors) console.log(`  ${red('✗')} ${e}`);

  if (errors.length) {
    console.log(`\n  ${red(b('REJECTED'))} — ${errors.length} problem(s) above.`);
    console.log(`  Fix them and run ${b('node scripts/validate.js')} again.\n`);
    process.exit(1);
  }

  console.log(`  ${grn('✓')} ${count} meme(s) in the vault`);
  console.log(`  ${grn('✓')} one token, one address, published consistently`);
  if (warnings.length) console.log(`  ${yel(`${warnings.length} warning(s)`)} — not blocking.`);
  console.log(`\n  ${grn(b('ACCEPTED'))} — welcome to the floor.\n`);
}

function main() {
  const token = readJson(path.join(ROOT, 'token.json'), 'token.json');
  const data = readJson(INDEX, 'memes/index.json');
  if (!token || !data) return report(0);

  if (!/^0x[0-9a-fA-F]{40}$/.test(token.address || '')) {
    fail('token.json: "address" must be a 20-byte hex address.');
  }
  if (!Array.isArray(data.memes)) {
    fail('memes/index.json must have a "memes" array.');
    return report(0);
  }

  const seenIds = new Set();
  const seenFiles = new Set();
  data.memes.forEach((m, i) => validateMeme(m, i, seenIds, seenFiles));
  findOrphans(seenFiles);
  if (token.address) validateSingleToken(token);

  report(data.memes.length);
}

main();
