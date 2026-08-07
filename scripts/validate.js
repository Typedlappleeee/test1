#!/usr/bin/env node
/**
 * NASDANQ — Listing Committee (automated)
 *
 * Checks every meme deposited in memes/index.json against the listing rules.
 * Zero dependencies. Run it before you open a PR:
 *
 *   node scripts/validate.js
 */

const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const MEMES = path.join(ROOT, 'memes');
const INDEX = path.join(MEMES, 'index.json');

const MAX_BYTES = 512 * 1024;
const OK_EXT = ['.svg', '.png', '.jpg', '.jpeg', '.gif', '.webp'];
const SECTORS = ['BLUE CHIP', 'COLLECTIBLE', 'DEFENSIVE', 'SPECULATIVE', 'DEEP FRIED', 'WHOLESOME'];

const errors = [];
const warnings = [];

const fail = (msg) => errors.push(msg);
const warn = (msg) => warnings.push(msg);

function readIndex() {
  let raw;
  try {
    raw = fs.readFileSync(INDEX, 'utf8');
  } catch {
    fail(`memes/index.json is missing. That is where listings live.`);
    return null;
  }
  try {
    return JSON.parse(raw);
  } catch (e) {
    fail(`memes/index.json is not valid JSON: ${e.message}`);
    fail(`Tip: a trailing comma after the last entry is the usual culprit.`);
    return null;
  }
}

function validateListing(entry, i, seenTickers, seenFiles) {
  const at = `listing #${i + 1}`;
  const id = entry && entry.ticker ? `${at} (${entry.ticker})` : at;

  if (typeof entry !== 'object' || entry === null || Array.isArray(entry)) {
    fail(`${at}: must be a JSON object.`);
    return;
  }

  for (const field of ['ticker', 'name', 'file', 'author', 'blurb']) {
    if (typeof entry[field] !== 'string' || !entry[field].trim()) {
      fail(`${id}: "${field}" is required and must be a non-empty string.`);
    }
  }
  if (errors.length && !entry.ticker) return;

  // Ticker: the thing that shows up on the board.
  if (typeof entry.ticker === 'string') {
    if (!/^[A-Z0-9]{3,6}$/.test(entry.ticker)) {
      fail(`${id}: ticker must be 3-6 chars, A-Z and 0-9 only (got "${entry.ticker}").`);
    }
    if (seenTickers.has(entry.ticker)) {
      fail(`${id}: ticker "${entry.ticker}" is already listed. Pick another one.`);
    }
    seenTickers.add(entry.ticker);
  }

  if (typeof entry.name === 'string' && entry.name.length > 48) {
    fail(`${id}: name must be 48 characters or fewer.`);
  }

  if (typeof entry.blurb === 'string') {
    if (entry.blurb.length > 140) {
      fail(`${id}: blurb must be 140 characters or fewer (got ${entry.blurb.length}).`);
    }
    if (!/[.!?]$/.test(entry.blurb.trim())) {
      warn(`${id}: blurb reads better ending in punctuation.`);
    }
  }

  if (typeof entry.author === 'string' && !/^@[A-Za-z0-9-]{1,39}$/.test(entry.author)) {
    fail(`${id}: author must be a GitHub handle like "@octocat".`);
  }

  if (entry.listed !== undefined && !/^\d{4}-\d{2}-\d{2}$/.test(entry.listed)) {
    fail(`${id}: "listed" must look like YYYY-MM-DD.`);
  }

  if (entry.sector !== undefined && !SECTORS.includes(entry.sector)) {
    fail(`${id}: sector must be one of ${SECTORS.map((s) => `"${s}"`).join(', ')}.`);
  }

  // The actual meme.
  if (typeof entry.file === 'string') {
    if (!entry.file.startsWith('assets/')) {
      fail(`${id}: "file" must live in memes/assets/ (got "${entry.file}").`);
    } else if (entry.file.includes('..')) {
      fail(`${id}: "file" must not escape memes/assets/.`);
    } else {
      const ext = path.extname(entry.file).toLowerCase();
      if (!OK_EXT.includes(ext)) {
        fail(`${id}: "${ext || 'no extension'}" is not an accepted format (${OK_EXT.join(', ')}).`);
      }
      const abs = path.join(MEMES, entry.file);
      if (!fs.existsSync(abs)) {
        fail(`${id}: memes/${entry.file} does not exist. Did you forget to commit the image?`);
      } else {
        const bytes = fs.statSync(abs).size;
        if (bytes > MAX_BYTES) {
          fail(`${id}: memes/${entry.file} is ${(bytes / 1024).toFixed(0)}KB, limit is 512KB.`);
        }
        if (seenFiles.has(entry.file)) {
          fail(`${id}: memes/${entry.file} is already listed under another ticker.`);
        }
        seenFiles.add(entry.file);
      }
    }
  }
}

function findOrphans(seenFiles) {
  const dir = path.join(MEMES, 'assets');
  if (!fs.existsSync(dir)) return;
  for (const f of fs.readdirSync(dir)) {
    if (f.startsWith('.')) continue;
    if (!seenFiles.has(`assets/${f}`)) {
      warn(`memes/assets/${f} is committed but not listed in index.json — it will not appear on the board.`);
    }
  }
}

function main() {
  const data = readIndex();
  if (!data) return report();

  if (!Array.isArray(data.listings)) {
    fail(`memes/index.json must have a "listings" array.`);
    return report();
  }

  const seenTickers = new Set();
  const seenFiles = new Set();
  data.listings.forEach((entry, i) => validateListing(entry, i, seenTickers, seenFiles));
  findOrphans(seenFiles);

  return report(data.listings.length);
}

function report(count = 0) {
  const bold = (s) => `[1m${s}[0m`;
  const red = (s) => `[31m${s}[0m`;
  const yellow = (s) => `[33m${s}[0m`;
  const green = (s) => `[32m${s}[0m`;

  console.log(bold('\n  NASDANQ LISTING COMMITTEE\n  ' + '─'.repeat(44)));

  for (const w of warnings) console.log(`  ${yellow('!')} ${w}`);
  for (const e of errors) console.log(`  ${red('✗')} ${e}`);

  if (errors.length) {
    console.log(`\n  ${red(bold('LISTING REJECTED'))} — ${errors.length} problem(s) above.`);
    console.log(`  Fix them and run ${bold('node scripts/validate.js')} again.\n`);
    process.exit(1);
  }

  console.log(`  ${green('✓')} ${count} meme(s) cleared for listing.`);
  if (warnings.length) console.log(`  ${yellow(`${warnings.length} warning(s)`)} — not blocking.`);
  console.log(`\n  ${green(bold('APPROVED'))} — welcome to the exchange floor.\n`);
}

main();
