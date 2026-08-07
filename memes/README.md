# 📥 The deposit window

This is the $NASDANQ meme vault. Anyone can deposit. No committee of taste, no
waiting list, nobody to ask.

```
memes/
├── index.json    ← the vault. Add your entry here.
└── assets/       ← your image goes here.
```

## Deposit in 4 steps

```bash
# 1 · drop your meme in
cp ~/my-best-meme.png memes/assets/brainlet.png

# 2 · add your entry to the end of "memes" in memes/index.json
# 3 · check yourself before CI does
node scripts/validate.js

# 4 · rebuild the board, commit, open the PR
node scripts/build.js
git add -A && git commit -m "deposit: expanding brainlet" && git push
```

## Your entry

```json
{
  "id":      "expanding-brainlet",
  "title":   "Expanding Brainlet",
  "file":    "assets/brainlet.png",
  "author":  "@your-handle",
  "added":   "2026-08-07",
  "caption": "Four panels. One thesis. Zero peer review."
}
```

| Field | Required | Rule |
| --- | :---: | --- |
| `id` | ✅ | Lowercase slug, 2–39 chars, `a–z 0–9 -`, unique in the vault |
| `title` | ✅ | ≤ 48 characters |
| `file` | ✅ | Path inside `assets/`. SVG · PNG · JPG · GIF · WebP. **512KB max** |
| `author` | ✅ | Your GitHub handle, `@like-this` |
| `caption` | ✅ | ≤ 160 chars, ending in punctuation. Deadpan. |
| `added` | — | `YYYY-MM-DD` |

## Writing the caption

The caption is the part people actually read. One line, said flatly, as if
you're reporting a fact rather than telling a joke.

- ✅ *"Fundamentals: none. Thesis: it's funny."*
- ✅ *"Four panels. One thesis. Zero peer review."*
- ❌ *"LOL this one is so funny 😂🚀🚀 wen moon"*

## What gets rejected

`scripts/validate.js` catches broken JSON, duplicate ids, missing files and
oversized images. Humans catch the rest:

- **Ads.** No logos, no products, no referral links, no "join my Telegram."
- **Other tokens.** No other tickers, no other contract addresses, no "next
  100x." There is one token here and this is not a listings board. CI enforces
  this one too.
- **Anything asking for a wallet.** Instant close, no discussion.
- **Real people as the punchline.** Public figures being publicly ridiculous is
  fair game. Private individuals are not.
- **Slurs, harassment, gore, sexual content, or anything targeting a group.**
- **Art you can't share.** Memes are folk culture and that's the spirit here,
  but if it's someone's watermarked commission, don't.

By depositing you're confirming you have the right to share the image and you're
fine with it being MIT-licensed alongside the rest of the repo.

## No git?

Open a [deposit issue](../.github/ISSUE_TEMPLATE/deposit-a-meme.yml), drag your
image into it, and someone will open the PR for you with you as the depositor.

---

*Verify the $NASDANQ contract address independently before acting on it, and
never share a seed phrase with anyone. This project will never DM you first.*
