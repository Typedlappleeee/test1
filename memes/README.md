# 📥 The deposit window

This is where the memes live. Anyone can deposit. There is no committee of
taste, no waiting list, and no one to ask for permission — just a JSON file and
a pull request.

```
memes/
├── index.json    ← the ledger. Add your entry here.
└── assets/       ← your image goes here.
```

## Deposit in 4 steps

```bash
# 1 · drop your meme in
cp ~/my-best-meme.png memes/assets/brainlet.png

# 2 · add your entry to the end of "listings" in memes/index.json
# 3 · let the committee check you before CI does
node scripts/validate.js

# 4 · rebuild the board, commit, open the PR
node scripts/build.js
git add -A && git commit -m "list \$BRNLT" && git push
```

## Your entry

```json
{
  "ticker": "BRNLT",
  "name":   "Expanding Brainlet",
  "file":   "assets/brainlet.png",
  "author": "@your-handle",
  "sector": "DEEP FRIED",
  "listed": "2026-08-07",
  "blurb":  "Four panels. One thesis. Zero peer review."
}
```

| Field | Required | Rule |
| --- | :---: | --- |
| `ticker` | ✅ | 3–6 chars, `A–Z` `0–9`, **unique across the exchange** |
| `name` | ✅ | ≤ 48 characters |
| `file` | ✅ | Path inside `assets/`. SVG · PNG · JPG · GIF · WebP. **512KB max** |
| `author` | ✅ | Your GitHub handle, `@like-this` |
| `blurb` | ✅ | ≤ 140 chars, ending in punctuation |
| `sector` | — | `BLUE CHIP` · `COLLECTIBLE` · `DEFENSIVE` · `SPECULATIVE` · `DEEP FRIED` · `WHOLESOME` |
| `listed` | — | `YYYY-MM-DD` |

## Picking a ticker

The ticker is the joke. Spend thirty seconds on it.

- ✅ `THISF`, `BRNLT`, `NPC`, `SIGMA`, `COPE` — reads like a real listing
- ❌ `MEME1`, `AAAAA`, `PLZ` — you can do better
- Squatting a good ticker with a lazy meme gets your PR closed. Firmly.

## What gets rejected

The validator catches broken JSON, duplicate tickers, missing files and
oversized images. Humans catch the rest:

- **Ads.** No logos, no products, no referral links, no "join my Telegram."
- **Anything asking for a wallet.** Instant close, no discussion.
- **Real people as the punchline.** Public figures being publicly ridiculous is
  fair game. Private individuals are not.
- **Slurs, harassment, gore, sexual content, or anything targeting a group.**
  This is a joke exchange, not a free-for-all.
- **Art you didn't make and can't share.** Memes are folk culture and that's the
  spirit here, but if it's someone's watermarked commission, don't.

By depositing, you're saying you have the right to share the image and you're
fine with it being MIT-licensed alongside everything else in this repo.

## Reserved tickers

`DANQ` is the coin itself. `NULL`, `TEST` and `ADMIN` are reserved so nobody has
to have that conversation later.

---

**Reminder:** NASDANQ is a parody. There is no token, nothing is for sale, and
the only thing you can deposit here is a meme. See the [full disclaimer](../README.md#️-the-part-that-is-not-a-joke).
