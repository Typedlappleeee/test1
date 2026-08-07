<div align="center">

```
 ███╗   ██╗ █████╗ ███████╗██████╗  █████╗ ███╗   ██╗ ██████╗
 ████╗  ██║██╔══██╗██╔════╝██╔══██╗██╔══██╗████╗  ██║██╔═══██╗
 ██╔██╗ ██║███████║███████╗██║  ██║███████║██╔██╗ ██║██║   ██║
 ██║╚██╗██║██╔══██║╚════██║██║  ██║██╔══██║██║╚██╗██║██║ ▄▄██║
 ██║ ╚████║██║  ██║███████║██████╔╝██║  ██║██║ ╚████║╚██████╔╝
 ╚═╝  ╚═══╝╚═╝  ╚═╝╚══════╝╚═════╝ ╚═╝  ╚═══╝╚═╝  ╚═══╝ ╚══▀▀═╝
```

### **The open meme exchange**

**Anyone can deposit a meme. Every meme gets a ticker.**
The memes are the asset — that was always the point.

[![Deposit a meme](https://img.shields.io/badge/▸_DEPOSIT_YOUR_MEME-22c55e?style=for-the-badge&labelColor=05070d)](#-how-to-deposit-your-meme)

[![Listings](https://img.shields.io/badge/dynamic/json?url=https%3A%2F%2Fraw.githubusercontent.com%2Ftypedlappleeee%2Ftest1%2Fmain%2Fmemes%2Findex.json&query=%24.listings.length&label=memes%20listed&color=a78bfa&style=flat-square)](memes/index.json)
[![Slots](https://img.shields.io/badge/open%20slots-∞-38bdf8?style=flat-square)](#-how-to-deposit-your-meme)
[![For sale](https://img.shields.io/badge/tokens%20for%20sale-0-f43f5e?style=flat-square)](#️-the-part-that-is-not-a-joke)
[![Deps](https://img.shields.io/badge/dependencies-0-22c55e?style=flat-square)](package.json)
[![License](https://img.shields.io/badge/license-MIT-06b6d4?style=flat-square)](LICENSE)

**[▸ Open the exchange floor](index.html)** · **[▸ The board](#-the-board)** · **[▸ Whitepaper](WHITEPAPER.md)**

</div>

---

## 🪙 What this is

$NASDANQ is a coin whose entire supply of *content* is crowdsourced. There is no
team picking which memes are worthy. **You deposit yours, it gets listed, it
trades forever.**

A deposit is a pull request:

1. Drop your image into [`memes/assets/`](memes/assets)
2. Add four lines to [`memes/index.json`](memes/index.json)
3. Open the PR — CI validates it and rebuilds the board

No account. No wallet. No gas. No permission needed. No one to ask.

> ### ⚠️ And the part that is not a joke, up top where you can't miss it
> **NASDANQ is a parody. There is no token. Nothing is for sale.** No presale,
> no whitelist, no airdrop, no "official support" DM. Nobody here will ever ask
> you for a wallet, a seed phrase, a signature, or money. The only thing you can
> deposit is a meme; the only thing you get back is a ticker symbol.
> [Full disclaimer ↓](#️-the-part-that-is-not-a-joke)

---

## 📥 How to deposit your meme

### The 60-second version

```bash
git clone https://github.com/typedlappleeee/test1.git nasdanq && cd nasdanq

cp ~/my-best-meme.png memes/assets/brainlet.png   # 1. drop it in
$EDITOR memes/index.json                          # 2. claim a ticker
node scripts/validate.js                          # 3. check yourself
node scripts/build.js                             # 4. rebuild the board
git commit -am "list \$BRNLT" && git push         # 5. open the PR
```

### Your entry in `memes/index.json`

```json
{
  "ticker": "BRNLT",
  "name":   "Expanding Brainlet",
  "file":   "assets/brainlet.png",
  "author":  "@your-handle",
  "sector": "DEEP FRIED",
  "blurb":  "Four panels. One thesis. Zero peer review."
}
```

### Listing rules (enforced by CI, not by vibes)

| Field | Rule |
| --- | --- |
| `ticker` | 3–6 chars, `A–Z` and `0–9`, **must be unique** — this is the fun part, take it seriously |
| `name` | ≤ 48 characters |
| `file` | Lives in `memes/assets/`. SVG, PNG, JPG, GIF or WebP. **512KB max.** |
| `author` | Your GitHub handle, `@like-this` |
| `sector` | One of `BLUE CHIP` `COLLECTIBLE` `DEFENSIVE` `SPECULATIVE` `DEEP FRIED` `WHOLESOME` |
| `blurb` | ≤ 140 characters. Write it like an analyst who has given up. |
| `listed` | Optional, `YYYY-MM-DD` |

The one editorial rule the robot can't check: **make it a meme, not an ad.** No
logos, no referral links, no "join my Telegram," nothing that needs a wallet.
Those PRs get closed without ceremony.

Full guide: **[CONTRIBUTING.md](CONTRIBUTING.md)** · **[memes/README.md](memes/README.md)**

---

## 📊 The board

<!-- listings:start -->
| Ticker | Meme | Sector | Last | Change | Deposited by |
| --- | --- | --- | ---: | ---: | --- |
| `$STONK` | Stonks Man | BLUE CHIP | 754.33 | 🔴 ▼ 11.64% | @nasdanq |
| `$DOGE` | Such Dog | BLUE CHIP | 619.97 | 🔴 ▼ 15.68% | @nasdanq |
| `$RARE` | Rare Pepe (unverified) | COLLECTIBLE | 334.62 | 🔴 ▼ 7.09% | @nasdanq |
| `$THISF` | This Is Fine | DEFENSIVE | 209.10 | 🟢 ▲ 16.46% | @nasdanq |
<!-- listings:end -->

*Quotes are a hash of the ticker. They move for the same reason real ones do —
someone wrote a function — except ours is 6 lines in [`scripts/build.js`](scripts/build.js)
where you can read it. This table is generated; run `node scripts/build.js` after
you deposit.*

---

## 💰 Tokenomics

**420,069,000 $DANQ**, distributed with the rigor this industry is famous for:

```
 40%  ███████████████████░░░░░░░░░░░░░░░░░░░░  Liquidity (locked in a real safe, physically)
 25%  ████████████░░░░░░░░░░░░░░░░░░░░░░░░░░░  Depositors — the people who bring the memes
 15%  ███████░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░  Treasury (a shoebox)
 10%  █████░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░  Meme R&D — 3 posters, full-time
  9%  ████░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░  Marketing (one guy, one megaphone)
  1%  ░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░  Team, vested over 400 years
```

[`contracts/NASDANQ.sol`](contracts/NASDANQ.sol) has **no owner, no mint, no
blacklist, no pause, no fee switch** — 70 lines of the most boring ERC-20 you
have ever read. That's the actual joke: the dangerous part of meme coins was
never the memes.

[`contracts/MemeVault.sol`](contracts/MemeVault.sol) is the on-chain version of
this repo — a permissionless registry where any address can deposit a meme hash
and claim a ticker. It costs nothing but gas, takes no fee, and holds no funds.
Neither contract is deployed anywhere.

---

## 🗺️ Roadmap

**Q1 — Denial**
- [x] Draw the logo in ASCII, we can't afford a designer
- [x] Ship the exchange floor
- [x] Open the deposit window to everyone
- [ ] Explain to a relative what this is

**Q2 — Adoption**
- [ ] 50 memes listed
- [ ] First genuine ticker-squatting dispute
- [ ] Community-elected Head of Vibes
- [ ] One (1) unsolicited "wen moon"

**Q3 — Institutional**
- [ ] A hedge fund misreads our ticker and buys $4M of an unrelated company
- [ ] Get delisted from an exchange we were never listed on

**Q4 — Mars**
- [ ] Mars
- [ ] Post-Mars strategy TBD

---

## 🔐 Security audit

<details>
<summary><b>Full audit report (click to expand)</b></summary>

<br>

**Auditor:** Kevin, my cousin, one semester of CS
**Scope:** everything
**Duration:** one (1) cup of coffee
**Methodology:** reading it

| Severity | Count | Findings |
| --- | --- | --- |
| 🔴 Critical | 0 | Nothing to exploit; nothing is deployed |
| 🟠 High | 0 | |
| 🟡 Medium | 1 | The entire premise |
| 🔵 Low | 1 | Kevin thinks `uint256` is "a lot of numbers" |
| ⚪ Info | 1 | Kevin would like to be paid |

> *"yeah it looks fine to me, is this what you do all day?"* — Kevin, 2026

</details>

---

## 📂 Repo layout

```
.
├── index.html              # The exchange floor. Self-contained, no build step.
├── memes/
│   ├── index.json          # ← the ledger. Your deposit goes here.
│   ├── assets/             # ← your meme goes here.
│   └── README.md           # Deposit guide
├── scripts/
│   ├── validate.js         # The Listing Committee (runs in CI)
│   ├── build.js            # Rebuilds index.html + this README's board
│   └── ticker.js           # Live-ish terminal ticker
├── contracts/
│   ├── NASDANQ.sol         # Boring, honest, undeployed ERC-20
│   └── MemeVault.sol       # Permissionless on-chain meme registry
└── WHITEPAPER.md           # 9 pages of confident nonsense
```

Everything runs on stock Node. There is no `package-lock.json` because there is
nothing to lock.

---

## ⚠️ The part that is not a joke

**NASDANQ is a parody project. No token exists. Nothing is for sale.**

There is no presale, no whitelist, no allocation, no airdrop, no staking, no
"official support team." Nobody involved with this repository will ever ask you
for a wallet address, a seed phrase, a signature, or money — because there is
nothing to buy.

**If someone shows you a "NASDANQ token" and links this repository as proof it's
legitimate, they are scamming you.** Close the tab and report them.

Nothing here is an offer, solicitation, or recommendation to buy or sell
anything. Not financial advice. Not legal advice. Not advice. Any resemblance to
a real exchange or a functioning financial system is coincidental and frankly
unflattering to them.

*Past performance of imaginary assets is not indicative of future results of
imaginary assets.*

<div align="center">

**Built with ❤️, 0 dependencies, and 0 tokens.**

`$DANQ · the chart only goes up because it's a CSS animation`

</div>
