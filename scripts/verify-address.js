#!/usr/bin/env node
/**
 * NASDANQ — contract address verifier
 *
 * The single most dangerous thing on any token page is a mistyped contract
 * address. So this repo doesn't ask you to trust the one it publishes: it
 * ships the checker.
 *
 * Recomputes the EIP-55 checksum of the address in token.json and confirms
 * every published copy of it — index.html, README.md — matches byte for byte.
 *
 *   node scripts/verify-address.js
 *
 * Zero dependencies: keccak-256 is implemented below, in ~60 lines.
 */

const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');

/* ── keccak-256 ─────────────────────────────────────────────────────────── */

const MASK = (1n << 64n) - 1n;
const ROUNDS = 24;

const RC = [
  0x0000000000000001n, 0x0000000000008082n, 0x800000000000808an, 0x8000000080008000n,
  0x000000000000808bn, 0x0000000080000001n, 0x8000000080008081n, 0x8000000000008009n,
  0x000000000000008an, 0x0000000000000088n, 0x0000000080008009n, 0x000000008000000an,
  0x000000008000808bn, 0x800000000000008bn, 0x8000000000008089n, 0x8000000000008003n,
  0x8000000000008002n, 0x8000000000000080n, 0x000000000000800an, 0x800000008000000an,
  0x8000000080008081n, 0x8000000000008080n, 0x0000000080000001n, 0x8000000080008008n,
];

// rho rotation offsets, indexed [x][y]
const ROT = [
  [0, 36, 3, 41, 18],
  [1, 44, 10, 45, 2],
  [62, 6, 43, 15, 61],
  [28, 55, 25, 21, 56],
  [27, 20, 39, 8, 14],
];

const rotl = (v, n) => (n === 0 ? v : ((v << BigInt(n)) | (v >> BigInt(64 - n))) & MASK);

function keccakF(A) {
  for (let round = 0; round < ROUNDS; round++) {
    // theta
    const C = [];
    for (let x = 0; x < 5; x++) C[x] = A[x] ^ A[x + 5] ^ A[x + 10] ^ A[x + 15] ^ A[x + 20];
    for (let x = 0; x < 5; x++) {
      const D = C[(x + 4) % 5] ^ rotl(C[(x + 1) % 5], 1);
      for (let y = 0; y < 5; y++) A[x + 5 * y] ^= D;
    }
    // rho + pi
    const B = new Array(25).fill(0n);
    for (let x = 0; x < 5; x++) {
      for (let y = 0; y < 5; y++) {
        B[y + 5 * ((2 * x + 3 * y) % 5)] = rotl(A[x + 5 * y], ROT[x][y]);
      }
    }
    // chi
    for (let x = 0; x < 5; x++) {
      for (let y = 0; y < 5; y++) {
        A[x + 5 * y] = B[x + 5 * y] ^ (~B[((x + 1) % 5) + 5 * y] & B[((x + 2) % 5) + 5 * y] & MASK);
      }
    }
    // iota
    A[0] ^= RC[round];
  }
  return A;
}

function keccak256(bytes) {
  const RATE = 136; // 1088 bits
  const padded = Buffer.alloc(Math.ceil((bytes.length + 1) / RATE) * RATE);
  bytes.copy(padded);
  padded[bytes.length] = 0x01; // keccak padding, not SHA3's 0x06
  padded[padded.length - 1] |= 0x80;

  const A = new Array(25).fill(0n);
  for (let off = 0; off < padded.length; off += RATE) {
    for (let i = 0; i < RATE / 8; i++) {
      A[i] ^= padded.readBigUInt64LE(off + i * 8);
    }
    keccakF(A);
  }

  const out = Buffer.alloc(32);
  for (let i = 0; i < 4; i++) out.writeBigUInt64LE(A[i], i * 8);
  return out;
}

/* ── EIP-55 ─────────────────────────────────────────────────────────────── */

function toChecksumAddress(address) {
  const lower = address.toLowerCase().replace(/^0x/, '');
  const hash = keccak256(Buffer.from(lower, 'ascii')).toString('hex');
  let out = '0x';
  for (let i = 0; i < lower.length; i++) {
    out += parseInt(hash[i], 16) >= 8 ? lower[i].toUpperCase() : lower[i];
  }
  return out;
}

/* ── self-test ──────────────────────────────────────────────────────────── */

function selfTest() {
  const empty = keccak256(Buffer.alloc(0)).toString('hex');
  const abc = keccak256(Buffer.from('abc', 'ascii')).toString('hex');
  const ok =
    empty === 'c5d2460186f7233c927e7db2dcc703c0e500b653ca82273b7bfad8045d85a470' &&
    abc === '4e03657aea45a94fc7d47ba826c8d667c0d1e6e33a64a036ec44f58fa12d6c45';
  if (!ok) {
    console.error('  ✗ keccak-256 self-test FAILED — do not trust this run');
    process.exit(1);
  }
}

/* ── main ───────────────────────────────────────────────────────────────── */

const c = { r: '[0m', b: '[1m', g: '[32m', red: '[31m', y: '[33m', dim: '[90m' };

function main() {
  selfTest();

  const token = JSON.parse(fs.readFileSync(path.join(ROOT, 'token.json'), 'utf8'));
  const published = token.address;

  console.log(`${c.b}\n  NASDANQ — CONTRACT ADDRESS VERIFICATION${c.r}`);
  console.log(`${c.dim}  ${'─'.repeat(60)}${c.r}`);
  console.log(`  keccak-256 self-test          ${c.g}✓ passes known vectors${c.r}`);

  if (!/^0x[0-9a-fA-F]{40}$/.test(published)) {
    console.log(`  ${c.red}✗ token.json address is not a valid 20-byte address${c.r}\n`);
    process.exit(1);
  }

  const canonical = toChecksumAddress(published);
  const matches = canonical === published;

  console.log(`  published in token.json       ${published}`);
  console.log(`  EIP-55 canonical form         ${canonical}`);
  console.log(
    `  checksum                      ${matches ? `${c.g}✓ valid${c.r}` : `${c.red}✗ MISMATCH${c.r}`}`
  );

  if (!matches) {
    console.log(
      `\n  ${c.red}${c.b}STOP.${c.r} The address in token.json fails its own checksum, which means\n` +
        `  at least one character is wrong. Do not publish it. Get the address\n` +
        `  again from the source and replace it.\n`
    );
    process.exit(1);
  }

  // Every published copy must be identical — no truncation drift, no typos.
  let mismatches = 0;
  for (const file of ['index.html', 'README.md', 'BRAND.md']) {
    const abs = path.join(ROOT, file);
    if (!fs.existsSync(abs)) continue;
    const body = fs.readFileSync(abs, 'utf8');
    const found = body.match(/0x[0-9a-fA-F]{40}/g) || [];
    const wrong = [...new Set(found)].filter((a) => a !== published);
    if (wrong.length) {
      mismatches += wrong.length;
      console.log(`  ${c.red}✗ ${file} contains a different address: ${wrong.join(', ')}${c.r}`);
    } else if (found.length) {
      console.log(`  ${file.padEnd(30)}${c.g}✓ ${found.length} copy/copies, all identical${c.r}`);
    }
  }

  if (mismatches) {
    console.log(`\n  ${c.red}${c.b}REJECTED${c.r} — the site publishes more than one address.\n`);
    process.exit(1);
  }

  console.log(`\n  ${c.g}${c.b}VERIFIED${c.r} — one address, valid checksum, published consistently.`);
  console.log(`  ${c.y}Always confirm it against an official channel before you act on it.${c.r}\n`);
}

main();
