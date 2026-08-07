<div align="center">

<!-- banner:start -->
<img src="brand/banner.svg" alt="NASDANQ — the original launchpool" width="900">
<!-- banner:end -->

# $NASDANQ

### The original launchpool.

**Taken down ten years ago. The developer is back.**

`0x51Fb76BE80ab6daAa345D818f4E06441816b4fEa`

[![Deposit](https://img.shields.io/badge/▸_DEPOSIT_YOUR_MEME-22c55e?style=for-the-badge&labelColor=05070d)](#-deposit-your-meme)

[![Vault](https://img.shields.io/badge/dynamic/json?url=https%3A%2F%2Fraw.githubusercontent.com%2FTypedlappleeee%2Ftest1%2Fmain%2Fmemes%2Findex.json&query=%24.memes.length&label=memes%20in%20the%20vault&color=a78bfa&style=flat-square)](memes/index.json)
[![Address](https://img.shields.io/badge/EIP--55_checksum-verified-22c55e?style=flat-square)](scripts/verify-address.js)
[![Deps](https://img.shields.io/badge/dependencies-0-22d3ee?style=flat-square)](package.json)
[![License](https://img.shields.io/badge/license-MIT-06b6d4?style=flat-square)](LICENSE)

**[▸ Open the site](index.html)** · **[▸ The vault](#-the-vault)** · **[▸ Brand kit](BRAND.md)** · **[▸ Verify the address](#-verify-the-address)**

</div>

---

## 🪙 $NASDANQ

**NASDANQ was the original launchpool.** The model existed here before the
category had a word for itself.

Then Nasdaq came after the name — one letter too close to their own, and one
developer against an exchange is not a fight, it's a schedule. It went dark.

**Ten years later the developer is back**, with the same name and the same idea,
for the biggest reversal in crypto history.

This repo is the project's home: **the brand, the vault, and the deposit window.**

| | |
| --- | --- |
| **Name** | NASDANQ |
| **Ticker** | `$NASDANQ` |
| **Contract** | `0x51Fb76BE80ab6daAa345D818f4E06441816b4fEa` |
| **Checksum** | EIP-55 valid — [verify it yourself](#-verify-the-address) |
| **Other tokens in this repo** | None. One token, and CI enforces it. |

> **Before you act on that address:** verify it independently. An address on a
> webpage is a claim, not proof — impostor tokens copy names, logos and sites.
> This project never asks you to connect a wallet, sign anything, or send funds,
> and nobody from it will ever DM you first. [Read this ↓](#️-read-this-part)

---

## 📥 Deposit your meme

The board is a public repo, so what's on it is decided by whoever shows up.

```bash
git clone https://github.com/Typedlappleeee/test1.git nasdanq && cd nasdanq

cp ~/my-best-meme.png memes/assets/brainlet.png   # 1. drop it in
$EDITOR memes/index.json                          # 2. add your entry
node scripts/validate.js                          # 3. check yourself
node scripts/build.js                             # 4. rebuild the board
git add -A && git commit -m "deposit: brainlet" && git push
```

Your entry in [`memes/index.json`](memes/index.json):

```json
{
  "id":      "expanding-brainlet",
  "title":   "Expanding Brainlet",
  "file":    "assets/brainlet.png",
  "author":  "@your-handle",
  "caption": "Four panels. One thesis. Zero peer review."
}
```

| Field | Rule |
| --- | --- |
| `id` | Lowercase slug, unique — `like-this` |
| `title` | ≤ 48 characters |
| `file` | In `memes/assets/`. SVG, PNG, JPG, GIF or WebP. **512KB max.** |
| `author` | Your GitHub handle, `@like-this` |
| `caption` | ≤ 160 characters. Deadpan. This is the part people read. |

No account, no wallet, no signature, no gas, nothing to pay. Can't use git?
Open a [deposit issue](.github/ISSUE_TEMPLATE/deposit-a-meme.yml) and someone
will list it for you, credited to you.

**The rule CI can't check:** make it a meme, not an ad. No logos, no referral
links, no other tickers, nothing that needs a wallet. Those get closed.

Full guide: **[memes/README.md](memes/README.md)** · **[CONTRIBUTING.md](CONTRIBUTING.md)**

---

## 🖼 The vault

<!-- vault:start -->
| | Meme | Caption | Deposited by |
| :---: | --- | --- | --- |
| <img src="memes/assets/trading-floor.svg" width="120" alt="The Floor"> | **The Floor** | Where the memes are quoted, shouted, and immediately regretted. | @nasdanq |
| <img src="memes/assets/deposit-window.svg" width="120" alt="The Deposit Window"> | **The Deposit Window** | Open 24/7. No account, no wallet, no permission. Insert meme. | @nasdanq |
| <img src="memes/assets/up-only.svg" width="120" alt="Due Diligence"> | **Due Diligence** | Fundamentals: none. Thesis: it's funny. Chart drawn on a napkin. | @nasdanq |
<!-- vault:end -->

*This table is generated — run `node scripts/build.js` after you deposit.*

---

## 🔍 Verify the address

A site telling you an address is correct proves nothing; anyone can write one.
So this repo ships the checker instead of asking for trust:

```bash
node scripts/verify-address.js
```

It implements keccak-256 from scratch (~60 lines, no dependencies), proves the
implementation against known test vectors, recomputes the EIP-55 checksum of the
address in [`token.json`](token.json), and fails if any published copy anywhere
in the repo differs by a single character.

```
  NASDANQ — CONTRACT ADDRESS VERIFICATION
  ────────────────────────────────────────────────────────────
  keccak-256 self-test          ✓ passes known vectors
  published in token.json       0x51Fb76BE80ab6daAa345D818f4E06441816b4fEa
  EIP-55 canonical form         0x51Fb76BE80ab6daAa345D818f4E06441816b4fEa
  checksum                      ✓ valid

  VERIFIED — one address, valid checksum, published consistently.
```

Independent of this repo: look it up on
[Etherscan](https://etherscan.io/token/0x51Fb76BE80ab6daAa345D818f4E06441816b4fEa)
or [Dexscreener](https://dexscreener.com/search?q=0x51Fb76BE80ab6daAa345D818f4E06441816b4fEa),
and confirm it against an official channel before acting on it.

---

## 🎨 Brand

The identity is in [`brand/`](brand) and free to use — see **[BRAND.md](BRAND.md)**.

| | |
| --- | --- |
| [`brand/coin.svg`](brand/coin.svg) | The coin mark: an **N** built from candlesticks |
| [`brand/wordmark.svg`](brand/wordmark.svg) | Mark + wordmark + strapline |
| [`brand/og.svg`](brand/og.svg) | 1200×630 social card |
| [`brand/favicon.svg`](brand/favicon.svg) | Favicon |

Green `#22c55e` · Cyan `#22d3ee` · Violet `#a78bfa` · Floor black `#05070d`

---

## 📂 Repo layout

```
.
├── index.html          # The site. Self-contained, no build step, no deps.
├── token.json          # The contract address. Typed once, here, and nowhere else.
├── brand/              # Coin mark, wordmark, social card, favicon
├── memes/
│   ├── index.json      # ← the vault. Your deposit goes here.
│   ├── assets/         # ← your meme goes here.
│   └── README.md       # Deposit guide
└── scripts/
    ├── validate.js     # Checks deposits; enforces one token, one address
    ├── build.js        # Rebuilds the board from token.json + memes/index.json
    └── verify-address.js # keccak-256 + EIP-55, from scratch
```

```bash
npm run validate   # check the vault
npm run build      # rebuild the board
npm run verify     # re-verify the contract address
```

There's no `package-lock.json` because there's nothing to lock.

---

## ⚠️ Read this part

- **This project never asks you for anything.** No wallet connection, no
  signature request, no payment form, no presale — on the site or anywhere in
  this repo. CI fails the build if anyone adds one.
- **Nobody will DM you first.** No support agent, no admin, no giveaway. Anyone
  doing that is an impostor. Never share a seed phrase or private key with
  anyone, ever, for any reason.
- **Verify the contract address independently** before acting on it. Impostor
  tokens copy names, logos and websites.
- **A meme coin has no intrinsic value**, and nobody can promise it will have
  any. Treat anything you put in as money you are prepared to lose entirely.
- **Nothing here is financial advice.** This repo publishes a brand, a meme
  vault, and one address. It publishes no price, no forecast, and no returns.

<div align="center">

<img src="brand/coin.svg" width="52" alt="">

**$NASDANQ · the original launchpool**

*Ten years later. Same name, same idea.*

</div>
